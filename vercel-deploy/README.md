# 省钱任意门 - Vercel 部署

## 一键部署

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/yourusername/cooldown-box)

## 手动部署步骤

1. 安装 Vercel CLI
   ```bash
   npm i -g vercel
   ```

2. 登录 Vercel
   ```bash
   vercel login
   ```

3. 部署
   ```bash
   cd vercel-deploy
   vercel --prod
   ```

4. 获得永久链接如 `https://cooldown-box.vercel.app`

## 文件说明

- `index.html` - 极简版预览（推荐）
- `vercel.json` - 部署配置

## 特性

- 纯前端，无需后端
- localStorage 数据持久化
- 响应式设计
