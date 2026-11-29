# 骑车梵高的立体模型是怎么做出来的

`assets/models/vincent.glb` 由这三步脚本从原始模型生成（原始模型约 28MB，不放进仓库）：

1. `simplify.mjs`：把约 49 万面的原始模型减到约 4.5 万面，只留颜色贴图并缩到 1024。
2. `orient.mjs`：把人物转到面朝正前方、左右居中。
3. `skin.mjs`：按量好的髋、膝、踝位置给两条腿装骨头并计算蒙皮，压缩后输出。

原始模型：按自己的角色设计图，用腾讯混元 3D 生成。脚本里的关节坐标是在这个模型上量出来的，换模型要重新量。
依赖：`npm i @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer sharp`。
