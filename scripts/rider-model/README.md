# 骑车梵高的立体模型是怎么做出来的

`assets/models/vincent.glb` 由这三步脚本从原始模型生成（原始模型约 28MB，不放进仓库）：

1. `simplify.mjs`：把约 49 万面的原始模型减到约 4.5 万面，只留颜色贴图并缩到 1024。
2. `orient.mjs`：把人物转到面朝正前方、左右居中。
3. `skin.mjs`：按量好的髋、膝、踝位置给两条腿装骨头并计算蒙皮，压缩后输出。

原始模型：按自己的角色设计图，用腾讯混元 3D 生成。脚本里的关节坐标是在这个模型上量出来的，换模型要重新量。
依赖：`npm i @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer sharp`。

## 自行车 `assets/models/bicycle.glb`

同样用腾讯混元 3D 按设计图生成（原始约 48 万面、32MB，不放进仓库），再：

1. `simplify2.mjs <比例> <原始.glb> <输出.glb> <误差>`：减面（用的是 `0.05 … 0.004`），只留颜色贴图。
2. `bikeprep.mjs <减面后.glb> <输出.glb> 2.36`：转到面朝前、按骑手腿长放大 2.36 倍，把两个车轮和曲柄（含踏板、牙盘）切成能各自转动的部件。它打印的尺寸（中轴、曲柄长、踏板位置、车座、车把、车篮）就是 `game3d.js` 里 `BIKE_MODEL` 的数值，换模型要一起改。

- `chainfix.mjs` — after `bikeprep.mjs`: moves the chain strands that fell inside the back wheel's circle out of `wheelB` into `frame`, so they stay still instead of turning with the wheel. `node chainfix.mjs in.glb out.glb` (same packages as above).
- `crankmerge.mjs` — after `chainfix.mjs`: the cut left half the crankset (lower chainring, one crank arm and its pedal) in `frame`, so those pedals never turned. It moves every gold-painted frame triangle around the bottom bracket into `crank` (frame-red tubes and the chain strands to the back wheel stay). `node crankmerge.mjs in.glb out.glb` (also needs `sharp`).

## 下车步行的站姿梵高 `assets/models/vincent-walk.glb`

同一张角色设计图，请 ChatGPT 画成手脚分开站立的姿势，再用腾讯混元 3D 生成（原始约 49 万面、30MB，不放进仓库）：

1. `simplify2.mjs 0.085 <原始.glb> <减面.glb> 0.02`：减面，只留颜色贴图。
2. `reweld.mjs <减面.glb> <输出.glb> 0.75`：去掉法线后合并重复顶点，再减一次面，重算平滑法线。
3. `skinwalk.mjs <上一步.glb> vincent-walk.glb`：装全身骨骼（髋、两条腿各三节、两只手臂各两节）并算蒙皮。关节坐标是在这个模型上量的，换模型要重新量。

## 镇上的人 `assets/models/npc-*.glb`

每个人物先请 ChatGPT 按梵高的画风画一张手脚分开的站姿设计图（在 `art-directions/npc/`），再用腾讯混元 3D：

1. 「模型生成 → 图生低模」，三角面，面数 6000：得到干净的低面数网格（没有贴图）。设计图先转成 JPEG（`sips -s format jpeg 图.png --out 图.jpg`）再传：1.8MB 的 PNG 会一直卡在「上传中」。
2. 「纹理绘制 → 图生纹理」，同一张设计图，2K：给这个网格配上贴图，下载 glb（约 5600 面、4900 顶点）。
3. `skinnpc.mjs <下载.glb> npc-xxx.glb '<关节配置 JSON>'`：装骨骼、算蒙皮，贴图缩到 1024，只留颜色贴图。关节坐标要在模型上量（`measure` 切片看肩、肘、腕、髋、膝、踝的位置）。长裙人物（女士、小女孩）传 `"legs": false`，只装手臂。

游戏里在 `NPC_MODELS` 登记：`k` 是放大倍数，`dyeFrom`/`dyes` 用来把衣服染成别的颜色（只改衣服的色相，不动脸和手）。没登记或读不到的人物仍用代码搭的小人。

当前人物的生成命令（关节是在各自模型上量的）：

```
node skinnpc.mjs man.glb npc-man.glb '{"J":{"body":[0,0.56,-0.03],"thighL":[0.075,0.56,-0.03],"shinL":[0.08,0.30,-0.04],"footL":[0.085,0.07,-0.05],"thighR":[-0.075,0.56,-0.03],"shinR":[-0.08,0.30,-0.04],"footR":[-0.085,0.07,-0.05],"armL":[0.15,0.80,-0.02],"foreL":[0.225,0.66,-0.01],"handL":[0.31,0.52,0.01],"armR":[-0.15,0.80,-0.02],"foreR":[-0.225,0.66,-0.01],"handR":[-0.31,0.52,0.01]},"leg":[0.36,0.52],"knee":[0.25,0.33],"ank":[0.05,0.10],"tex":1024}'
node skinnpc.mjs farmer.glb npc-farmer.glb '{"J":{"body":[0,0.50,-0.02],"thighL":[0.075,0.50,-0.02],"shinL":[0.085,0.26,-0.03],"footL":[0.09,0.08,-0.03],"thighR":[-0.075,0.50,-0.02],"shinR":[-0.085,0.26,-0.03],"footR":[-0.09,0.08,-0.03],"armL":[0.15,0.79,-0.02],"foreL":[0.26,0.645,-0.01],"handL":[0.335,0.52,0.0],"armR":[-0.15,0.79,-0.02],"foreR":[-0.26,0.645,-0.01],"handR":[-0.335,0.52,0.0]},"leg":[0.32,0.47],"knee":[0.21,0.31],"ank":[0.05,0.11],"tex":1024}'
node skinnpc.mjs woman.glb npc-woman.glb '{"J":{"body":[0,0.6,0],"armL":[0.115,0.80,0],"foreL":[0.20,0.66,0.01],"handL":[0.295,0.50,0.03],"armR":[-0.115,0.80,0],"foreR":[-0.20,0.66,0.01],"handR":[-0.295,0.50,0.03]},"legs":false,"armOut":0.105,"tex":1024}'
node skinnpc.mjs kid.glb npc-kid.glb '{"J":{"body":[0,0.45,0],"armL":[0.12,0.675,-0.01],"foreL":[0.215,0.595,0],"handL":[0.31,0.52,0.01],"armR":[-0.12,0.675,-0.01],"foreR":[-0.215,0.595,0],"handR":[-0.31,0.52,0.01]},"legs":false,"armOut":0.13,"tex":1024}'
```

## 马车 `assets/models/carriage.glb`

设计图同样由 ChatGPT 按这套画风画（一匹马、车厢、车夫，一个整体），混元 3D「高模生成 → 图生3D」500k 面，带贴图：

1. `simplify2.mjs 0.045 <原始.glb> carriage_lo.glb 0.012`：减到约 5 万面。
2. `carprep.mjs carriage_lo.glb carriage.glb 8`：放大 8 倍（和人物相称），把前后两根轴上的车轮切成能转的部件。车轴位置和轮半径写在脚本的 `HUB` 里，换模型要重新量；它打印的轮半径就是 `game3d.js` 里 `CAR_MODEL` 的数值。

## 马车的马腿（horselegs.mjs）
马原来和车厢是一整块，只能滑着走。先 `node carprep.mjs carriage_lo.glb carriage-wheels.glb 8` 切轮子，再 `node horselegs.mjs carriage-wheels.glb carriage.glb` 把四条腿（腹部 y<1.42 以下、按左右前后四个框）切成 legHL/legHR/legFL/legFR，各自放在髋部，游戏里按小跑（对角两条一起）摆动。换马车模型后要重新跑这一步，check.mjs 会检查四条腿都在。
