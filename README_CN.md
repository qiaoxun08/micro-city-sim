# Micro City Sim

同一条街，晴天和风暴中的车流差多少？这座 TypeScript + Canvas 小城可以切换五种天气，复制链接就能把相同开局发给朋友。

[在线演示](https://demo.xunqiao.xyz/micro-city-sim/?lang=zh)（[海外 / GitHub Pages 备用](https://qiaoxun08.github.io/micro-city-sim/?lang=zh)）· [更多项目](https://xunqiao.xyz/projects) · [English](README.md) · [快速开始](#快速开始) · [![CI](https://github.com/qiaoxun08/micro-city-sim/actions/workflows/ci.yml/badge.svg)](https://github.com/qiaoxun08/micro-city-sim/actions/workflows/ci.yml) [![MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[![小城路网中的车流与天气变化](assets/demo.gif)](https://demo.xunqiao.xyz/micro-city-sim/?seed=42&density=46&intensity=1&lang=zh&weather=storm&time=18)

**用同一个种子 42 试三种开局**　[晴天早高峰](https://demo.xunqiao.xyz/micro-city-sim/?seed=42&density=46&intensity=1&lang=zh&weather=clear&time=8) · [黄昏风暴](https://demo.xunqiao.xyz/micro-city-sim/?seed=42&density=46&intensity=1&lang=zh&weather=storm&time=18) · [雪夜](https://demo.xunqiao.xyz/micro-city-sim/?seed=42&density=46&intensity=1&lang=zh&weather=snow&time=21)

## 快速开始

准备 Node.js 20+ 和 npm 10+，执行后打开 Vite 打印的地址。

```bash
git clone https://github.com/qiaoxun08/micro-city-sim.git
cd micro-city-sim
npm ci
npm run dev
```

## 天气与车速

1. 把天气强度调到 `1`，按 **1** 切到晴天，观察平均速度。
2. 按 **5** 切到风暴。[天气模型](src/core/weather.ts)会把车辆速度上限降到晴天的 **55%**。实际车速还受跟车距离和信号灯影响。
3. 按**空格**暂停，导出包含种子、控制参数和当前状态的 JSON 快照。按 **R** 可随机换一座城。

手机上直接点画布下的天气按钮。点「复制场景链接」会保留种子、天气、时间、密度、速度和两组开关，从时间零重新运行。[链接参数](src/scenario.ts)与 JSON 快照里的当前车位分开保存。想精确比较两次运行，还要使用相同的时间步长和操作序列。模拟数据均为合成数据。

[模拟循环](src/core/simulation.ts) · [信号灯时序](src/core/signals.ts) · [画布渲染](src/render/canvas.ts) · [测试](tests/core.test.ts)

运行 `npm run check` 可完成类型检查、测试和生产构建。

[架构](ARCHITECTURE.md) · [贡献指南](CONTRIBUTING.md) · [安全反馈](SECURITY.md) · [更新记录](CHANGELOG.md) · [MIT](LICENSE)
