# HybridomaMiner GUI - 本地部署指南

HybridomaMiner GUI 是一个基于 Node.js (Express) 和 React (Vite) 构建的全栈本地/云端部署应用程序。

## 1. 运行环境准备 (Prerequisites)

在部署之前，请确保您的本地服务器或计算机上已安装以下基础环境：
- **Node.js**: 推荐 v18.0.0 或更高版本 (支持 ES Modules & 现代 Node API)。
- **包管理器**: `npm` (随 Node.js 一起安装) 或 `yarn` / `pnpm`。
- **操作系统**: Windows, macOS, 或 Linux (推荐 Ubuntu/CentOS 用于生产环境)。

## 2. 获取代码并初始化

如果您从 AI Studio 导出了 ZIP 文件或同步到了 GitHub：

1. 解压项目压缩包或克隆 Git 仓库：
   ```bash
   git clone <您的仓库地址>
   cd <项目目录>
   ```

2. 安装所有必须的依赖包：
   ```bash
   npm install
   ```

## 3. 开发环境运行 (Development)

如果您希望在本地继续开发、调试代码或修改页面视图，可以使用以下命令启动内置了 Vite 热更新中间件的开发服务器：

```bash
npm run dev
```
- 控制台将显示：`Server running on http://0.0.0.0:3000`
- 在浏览器中访问 `http://localhost:3000` 即可实时预览修改。

## 4. 生产环境构建与部署 (Production Deployment)

为了获得最佳性能并在本地/内网服务器上长期运行，您需要将其编译为生产版本。

1. **执行全局构建** 
   这一步会利用 Vite 打包前端 React 静态资源到 `dist/` 目录，并利用 esbuild 将后端的 TypeScript 代码压缩编译为单文件 `dist/server.cjs`。
   ```bash
   npm run build
   ```

2. **启动生产服务器**
   构建完成后，使用 Node 直接运行编译后的后端执行文件：
   ```bash
   npm run start
   ```
   或者直接运行 `node dist/server.cjs`。

## 5. 附加配置说明 (高级)

- **服务端口 (Port)**: 默认绑定在 `3000` 端口。如果在内网冲突，您可以手动修改 `server.ts` 中的 `PORT` 常量，然后重新执行 `npm run build`。
- **上传文件目录**: 应用会自动在根目录下创建一个 `uploads/` 文件夹，用于暂时挂载通过表单上传的 FASTA 序列文件。请确保运行该 Node 进程的系统用户对项目根目录拥有**读写权限**。
- **持久化运行工具**: 在真实的生产（服务器）环境中，我们强烈建议使用进程守护工具（如 `pm2`）来维持后台运行：
  ```bash
  npm install -g pm2
  pm2 start npm --name "hybridoma-miner" -- run start
  ```

## 6. 集成已有的 IgBLAST与本地数据库 (生产部署核心)

当前项目的前端 GUI 与任务列表均已完善，您可以直接启动使用。由于您本地已经下载并编译好了相关的引擎和数据，下面将指导您修改服务端代码，将真正的 IgBLAST 调用连接到系统中。

### 6.1 检查已有环境依赖

运行 Node.js Express 后端服务器之前，请确保启动它的守护进程 (PM2 / Terminal) 处于以下环境配置下：
1. **系统路径 (PATH)**：您的 IgBLAST 核心程序存在于 `/share/users/zengxin/data/AI_tools/Igblast/bin/` 中，必须能在该进程下通过 `igblastn` 直接命中。
2. **IGDATA 环境变量**：包含打分矩阵与辅助锚点信息，请在开启服务器前 export 对应路径：
   `export IGDATA=/share/users/zengxin/data/AI_tools/Igblast/share/igblast`
3. **数据库资源**：确认 `/share/users/zengxin/data/AI_tools/Igblast/database` 目录下已存在形如 `imgt_mouse_ig_v.nhr` / `.nin` 的编译完毕格式。

### 6.2 在 Server.ts 中真实挂载计算引擎

在您准备进行实际全栈部署前，需要调整后端的 `server.ts` 原生路由来调用本地命令。将 `/api/jobs` 中现有的模拟进程 (`setTimeout`) 替换为 Node 的子进程 (`child_process.spawn`)。

**推荐的改造模板:**

```typescript
import { spawn } from 'child_process';
import path from 'path';

// 在 app.post('/api/jobs') 路由中:
const DbBasePath = '/share/users/zengxin/data/AI_tools/Igblast/database';

// 遍历上传的 req.files 数组触发分析
const inputFile = req.files[0].path; // 如: uploads/16892...fasta
const jobId = Date.now().toString();

// 根据用户传入的 species 和 scheme 拼装系统真实的执行参数
const igblastArgs = [
  '-germline_db_V', path.join(DbBasePath, `imgt_${species}_ig_v`),
  '-germline_db_D', path.join(DbBasePath, `imgt_${species}_ig_d`),
  '-germline_db_J', path.join(DbBasePath, `imgt_${species}_ig_j`),
  '-auxiliary_data', `optional_file/${species}_gl.aux`, // 相对于 IGDATA
  '-query', inputFile,
  '-domain_system', scheme,  // imgt / kabat
  '-ig_seqtype', 'Ig',
  '-outfmt', '19', 
  '-out', `${inputFile}.out`
];

// 利用 spawn 唤起系统层级的 IgBLASTn
const igblastProcess = spawn('igblastn', igblastArgs, {
   // 将 IGDATA 透传给子进程，保证内部调用正确找到评分矩阵
   env: { ...process.env, IGDATA: '/share/users/zengxin/data/AI_tools/Igblast/share/igblast' }
});

// 即时抓取引擎输出并发送给 GUI 的 TerminalLogs
igblastProcess.stdout.on('data', (data) => {
   updateJobStatus(jobId, data.toString(), 50, 'info');
});

// 运行闭环
igblastProcess.on('close', (code) => {
   if(code === 0) {
      // 执行成功，解析生成的 `${inputFile}.out` 或者交给 Python 处理，然后入库。
      completeJob(jobId);
   } else {
      updateJobStatus(jobId, '引擎异常退出', 0, 'error');
   }
});
```

## 7. 任务记录存储 (数据库在哪)

当前系统使用了一个**进程内存级的 Map**缓冲器 (`const jobs = new Map()`)。其好处是免安装即可给您的实验室展示全貌。
若是用于正式部署：
1. **替换为 SQLite**: 最简单。在 `server.ts` 引入 `better-sqlite3` ，应用将在当前目录下持续生成 `hybridoma.sqlite` 文件存储。
2. **生成结果文件**: 为了避开重型的数据库维护，建议将分析结果（JSON格式或 CSV/Excel）随上传的文件一同存入 `uploads/` 内新建的任务对应文件夹中（例如 `uploads/<job_id>_result.json`），然后借由 `server.ts` 解析该文件再发给前台浏览。
