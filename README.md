# time-flow-art

以「时间流逝」为主题的 Three.js 互动艺术作品。

## 开发体验

项目已配置完整的工程化工具链，以下是可用命令：

| 命令 | 说明 |
| --- | --- |
| `pnpm dev` | 启动开发服务器（端口 3000） |
| `pnpm build` | 生产构建，输出到 `dist/` |
| `pnpm preview` | 预览生产构建产物 |
| `pnpm lint` | 检查代码规范（ESLint） |
| `pnpm lint:fix` | 自动修复可修复的 lint 问题 |
| `pnpm format` | 格式化代码（Prettier） |
| `pnpm test` | 运行测试（Vitest，watch 模式） |

### 代码规范

- **ESLint** — 使用 `@eslint/js` 推荐规则 + Prettier 集成，适配 JS / Three.js 场景
- **Prettier** — 统一格式化风格（单引号、分号、尾逗号、4 空格缩进）
- 配置文件：`eslint.config.js`、`.prettierrc`

### Pre-commit 钩子

通过 **Husky + lint-staged**，每次 `git commit` 前自动对暂存文件执行 ESLint 修复和 Prettier 格式化，确保提交的代码符合规范。

### 测试

测试框架使用 **Vitest**，测试文件放在 `test/` 目录下。目前为空壳，后续可按需补充用例。

### CI

GitHub Actions 工作流（`.github/workflows/ci.yml`）在 Pull Request 时自动运行：

1. **Lint** — `pnpm lint`
2. **Build** — `pnpm build`
3. **Test** — `pnpm test --run`
