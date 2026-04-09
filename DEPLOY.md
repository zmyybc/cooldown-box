# 🚀 部署指南

## 快速获得永久链接

### 方案 1: Vercel 一键部署（推荐）

1. Fork 本项目到 GitHub
2. 登录 [vercel.com](https://vercel.com)（可用 GitHub 账号）
3. 点击 "Add New Project"
4. 选择 fork 的仓库
5. 点击 Deploy
6. 获得 `https://your-project.vercel.app` 永久链接

### 方案 2: 直接上传

1. 下载 `vercel-deploy/` 文件夹
2. 登录 [vercel.com](https://vercel.com)
3. 拖拽文件夹到 Vercel 仪表板
4. 自动部署完成

### 方案 3: Netlify 部署

1. 登录 [netlify.com](https://netlify.com)
2. 拖拽 `vercel-deploy/index.html`
3. 获得永久链接

## 当前临时链接

- **极简版**: https://veola-ommatidial-linnie.ngrok-free.dev/preview-simple.html
- **完整版**: https://veola-ommatidial-linnie.ngrok-free.dev/preview.html
- **等级系统**: https://veola-ommatidial-linnie.ngrok-free.dev/level-system.html
- **支付拦截演示**: https://veola-ommatidial-linnie.ngrok-free.dev/interception-demo.html

⚠️ 临时链接 24 小时后失效

## 文件说明

| 文件 | 大小 | 说明 |
|------|------|------|
| `preview-simple.html` | 40KB | 极简版（推荐）|
| `preview.html` | 98KB | 完整版 |
| `preview-v2.html` | 118KB | 增强版（含分享解析）|
| `test-tools/` | - | 测试工具 |
| `vercel-deploy/` | - | Vercel 部署包 |

## 自托管

任何静态文件托管服务均可：
- GitHub Pages
- Cloudflare Pages
- AWS S3
- 阿里云 OSS
- 腾讯云 COS
