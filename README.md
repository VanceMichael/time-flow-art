# time-flow-art

以「时间流逝」为主题的 Three.js 互动艺术作品。

## 快速开始

```bash
# 安装依赖
pnpm install

# 启动开发服务器
pnpm dev

# 构建生产版本
pnpm build

# 预览生产构建
pnpm preview
```

## 开发体验

### 代码质量

项目已集成 ESLint + Prettier 进行代码质量和格式检查。

```bash
# 检查代码问题
pnpm lint

# 自动修复可修复的代码问题
pnpm lint:fix

# 格式化所有代码
pnpm format
```

ESLint 配置针对 JavaScript 和 Three.js 项目做了优化：

- 支持 ES Module 语法
- 预置了 Three.js、gsap 等库的全局变量
- 合理的规则集，既保持代码规范又不会过于苛刻

### Git 提交钩子

项目使用 husky + lint-staged 配置了 pre-commit 钩子：

- 提交时会自动运行 ESLint 修复和 Prettier 格式化
- 只检查暂存区（staged）的文件，速度快
- 确保提交的代码符合规范

无需手动配置，安装依赖后 husky 会自动激活（通过 `prepare` 脚本）。

### 测试

使用 Vitest 作为测试框架：

```bash
# 运行所有测试
pnpm test
```

测试文件放在 `test/` 目录下，文件名以 `.test.js` 或 `.spec.js` 结尾。

当前只有一个烟雾测试（smoke test），确保测试框架正常工作。后续可以根据需要添加具体的测试用例。

### CI/CD

项目配置了 GitHub Actions CI 流程：

- **触发条件**：向 `main` 或 `master` 分支提交 Pull Request 时
- **执行任务**：
  1. 安装依赖
  2. 运行 `pnpm lint` 检查代码
  3. 运行 `pnpm test` 执行测试
  4. 运行 `pnpm build` 确保可以正常构建

这确保了所有 PR 在合并前都经过代码质量检查和构建验证。

## 技术栈

- Vite 5
- Three.js
- gsap
- ESLint
- Prettier
- Vitest
- husky + lint-staged
