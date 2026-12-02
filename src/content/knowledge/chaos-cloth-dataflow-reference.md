---
title: Chaos Cloth Dataflow：资产构建与节点参考
excerpt: 按导入、网格、权重和配置节点查阅 ClothCollection 构建过程。
date: '2026-07-02'
category: Physics
subtopic: Deformables
tags:
  - Chaos
  - 布料
  - Cloth
  - XPBD
  - PBD
  - 约束
readTime: 阅读约22分钟
kind: source
level: advanced
pageType: source-analysis
aliases: []
prerequisites:
  - chaos-cloth
nextArticles: []
related:
  - chaos-cloth
sources: []
reviewStatus: review
readingOrder: 29
---

Cloth Dataflow 节点在编辑器阶段处理网格、属性和配置，输出运行时可消费的 ClothCollection。本文维护具体节点属性与创建条件，保留源码路径和版本限制。

## Dataflow 节点详解

> 以下节点均来自 `ChaosClothAssetDataflowNodes` 插件源码（路径：`Engine/Plugins/ChaosClothAssetDataflowNodes/Source/ChaosClothAssetDataflowNodes`）。所有标记为 `Deprecated` 的节点（如 `AddWeightMapNode`、`AttributeNode`、`DatasmithImportNode`、`MergeClothCollectionsNode`、`SimulationLongRangeAttachmentConfigNode`、`SimulationMultiResConfigNode`、全部 PBD 专用约束配置节点、全部 XPBD 专用约束配置节点等）均不在此文档范围内。

### 导入节点

#### ImportNode — 布料资产导入

将已有的 Cloth Asset 导入到 Dataflow 图中作为 ClothCollection。

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| ClothAsset | `UChaosClothAsset*` | — | 要导入的布料资产 |
| ImportLod | `int32` | 0 | 导入的 LOD 级别，每次只能导入一个 LOD |

#### SkeletalMeshImportNode — 骨骼网格导入

将骨骼网格资产导入为布料的模拟网格和/或渲染网格。

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| SkeletalMesh | `USkeletalMesh*` | — | 要导入的骨骼网格 |
| bImportSimMesh | `bool` | true | 是否导入模拟网格 |
| bImportRenderMesh | `bool` | true | 是否导入渲染网格 |
| LODIndex | `int32` | 0 | 骨骼网格 LOD 级别 |
| bImportSingleSection | `bool` | false | 启用单 Section 导入模式 |
| SectionIndex | `int32` | 0 | 导入的 Section 索引 |
| UVChannel | `int32` | 0 | 用于导入 2D 模拟网格模式的 UV 通道。设为 -1 则自动将 3D 模拟网格展开为 2D 模式 |
| UVScale | `FVector2f` | (1,1) | 填充 Sim Mesh 位置时应用的 UV 缩放 |
| bSetPhysicsAsset | `bool` | false | 是否设置与骨骼网格相同的物理资产 |
| bImportSimMorphTargets | `bool` | false | 导入 Morph Target 作为模拟形变目标 |

#### StaticMeshImportNode — 静态网格导入

将静态网格资产导入为布料的模拟网格和/或渲染网格。属性与 SkeletalMeshImportNode 类似，但不支持蒙皮相关选项。

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| StaticMesh | `UStaticMesh*` | — | 要导入的静态网格 |
| bImportSimMesh | `bool` | true | 是否导入为模拟网格 |
| bImportRenderMesh | `bool` | true | 是否导入为渲染网格 |
| LODIndex | `int32` | 0 | 静态网格 LOD 级别 |
| SimMeshSection | `int32` | -1 | 作为模拟网格导入的材质 Section（-1 为全部） |
| RenderMeshSection | `int32` | -1 | 作为渲染网格导入的材质 Section（-1 为全部） |
| UVChannel | `int32` | 0 | 用于 2D 模拟网格模式的 UV 通道 |
| UVScale | `FVector2f` | (1,1) | UV 缩放 |

#### ImportSimulationCacheNode — 模拟缓存导入

从模拟缓存中设置顶点值。集合的拓扑保持不变。

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| ImportedCache | `UChaosCacheCollection*` | — | 要导入的缓存 |
| CacheIndex | `int32` | 0 | 读取的缓存索引 |
| CacheTime | `float` | 0 | 读取的缓存时间 |
| Transform | `FTransform` | — | 缓存数据变换 |
| ParticleOffset | `int32` | 0 | 粒子缓存偏移 |
| bUpdateSimulationMesh | `bool` | true | 从缓存更新模拟网格 |
| bRecalculateNormals | `bool` | true | 基于导入位置重计算模拟法线 |
| bUpdateRenderMesh | `bool` | false | 通过代理变形器数据更新渲染网格 |

### 终端节点

#### TerminalNode — 布料终端节点

Dataflow 图的终端节点，从 ClothCollection 生成布料资产。

| 属性 | 类型 | 说明 |
|------|------|------|
| CollectionLods | `TArray<FManagedArrayCollection>` | 每个 LOD 的输入布料集合 |
| Refresh | `FDataflowFunctionProperty` | 手动刷新资产（开发调试用，Dataflow 变更时自动刷新） |

### 网格操作节点

#### RemeshNode — 重新网格化

对布料表面进行重新网格化，以获得指定的网格分辨率。

> 注意：Accessory Meshes、Weight Maps、Skinning Data、Self Collision Spheres 和 Long Range Attachment Constraints 会在输出网格上重建，但其他 Selections 会被移除。

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| bRemeshSim | `bool` | true | 是否对模拟网格重新网格化 |
| bRemeshRender | `bool` | false | 是否对渲染网格重新网格化 |
| RemeshMethodRender | `EChaosClothAssetRemeshMethod` | Remesh | 渲染网格重网格化方法（Remesh / Simplify） |
| SelectionSourceSim/Render | `EChaosClothAssetRemeshSelectionSource` | DensityMapInput | 选择来源（Selection 输入 / DensityMap 输入+阈值） |
| DensityMapSim/Render | `WeightedValueNonAnimatable` | (100,200) | 目标网格分辨率范围（输入三角形分辨率的百分比） |
| DensityMapThresholdSim/Render | `float` | 1.0 | 密度图转选择集的阈值 |
| TargetPercentRender | `int32` | 100 | Simplify 方法的目标分辨率百分比 |
| IterationsSim/Render | `int32` | 10 | 重网格化迭代次数 |
| SmoothingSim/Render | `double` | 0.25 | 平滑因子 |
| bRemeshRenderSeams | `bool` | false | 是否沿渲染网格边界查找匹配顶点并单独重网格化 |

#### RecalculateNormalsNode — 重计算法线

重新计算几何体的法线。实验性功能，仅处理渲染几何体。

#### ReverseNormalsNode — 反转法线

反转模拟网格和/或渲染网格的法线和/或三角形绕序。

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| bReverseSimMeshNormals | `bool` | true | 反转模拟网格法线 |
| bReverseSimMeshWindingOrder | `bool` | false | 反转模拟网格三角形绕序 |
| bReverseRenderMeshNormals | `bool` | true | 反转渲染网格法线 |
| bReverseRenderMeshWindingOrder | `bool` | false | 反转渲染网格三角形绕序 |
| SimPatterns / RenderPatterns | `TArray<int32>` | — | 指定操作的 Pattern（空为全部） |

#### TransformPositionsNode — 变换位置

对模拟网格的 2D 位置、3D 位置和渲染网格位置施加缩放、旋转、平移变换。

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| bTransform2DSimPositions | `bool` | false | 启用 2D 模拟位置变换 |
| Sim2DScale / Sim2DRotation / Sim2DTranslation | — | (1,1)/0/(0,0) | 2D 缩放/旋转（度）/平移 |
| bTransform3DSimPositions | `bool` | false | 启用 3D 模拟位置变换 |
| Sim3DScale / Sim3DRotation / Sim3DTranslation | — | (1,1,1)/(0,0,0)/(0,0,0) | 3D 缩放/旋转（欧拉角）/平移 |
| bTransformRenderPositions | `bool` | false | 启用渲染位置变换 |
| RenderScale / RenderRotation / RenderTranslation | — | (1,1,1)/(0,0,0)/(0,0,0) | 渲染缩放/旋转/平移 |

#### TransformUVsNode — 变换 UV

对布料模式的 UV 坐标施加缩放、旋转、平移变换。

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| Scale / Rotation / Translation | — | (1,1)/0/(0,0) | UV 缩放/旋转（度）/平移 |
| Pattern | `int32` | -1 | 变换的 Pattern（-1 为全部） |
| UVChannel | `int32` | -1 | 变换的 UV 通道（-1 为全部） |

#### BlendVerticesNode — 混合顶点

从另一个 ClothCollection 混合顶点值。集合的拓扑保持不变。

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| BlendCollection | `FManagedArrayCollection` | — | 要混合的集合 |
| BlendingWeight | `float` | 1.0 | 混合权重（0=保留原值，1=使用 BlendCollection 值） |
| bRequireSameVertexCounts | `bool` | true | 要求顶点数匹配（否则混合共享子集） |
| bBlend2DSimPositions / bBlend3DSimPositions / bBlendSimNormals | `bool` | true | 混合 2D/3D 模拟位置/模拟法线 |
| bBlendRenderPositions / bBlendRenderNormalsAndTangents / bBlendRenderUVs / bBlendRenderColors | `bool` | true | 混合渲染位置/法线切线/UV/颜色 |

#### CopySimulationToRenderMeshNode — 复制模拟到渲染

将模拟网格复制到渲染网格，用于渲染模拟网格或当不需要单独的渲染网格时。

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| Material | `UMaterialInterface*` | — | 渲染网格的新材质 |
| bGenerateSingleRenderPattern | `bool` | true | 生成单个渲染 Pattern 而非每个 Sim Pattern 一个 |

#### DeleteElementNode — 删除元素

从 ClothCollection 中删除特定元素。

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| bDeleteSimMesh | `bool` | false | 删除模拟网格 |
| bDeleteRenderMesh | `bool` | false | 删除渲染网格 |
| Group | `FChaosClothAssetNodeSelectionGroup` | — | 要删除的元素组类型（SimVertices3D / RenderVertices / SimFaces 等） |
| Elements | `TArray<int32>` | — | 要删除的元素索引（空为全部） |
| SelectionName | `ConnectableIStringValue` | — | 要删除的选择集名称 |

#### StripUserAttributesNode — 剥离用户属性

从 ClothCollection 中剥离未被属性引用的用户属性（Weight Maps、Sets、Face Int Maps），减小资产体积。

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| bStripUnusedSimWeightMaps | `bool` | true | 剥离未使用的模拟权重图 |
| ExtraSimWeightMaps | `TArray<FString>` | — | 额外保留的模拟权重图名称 |
| bStripUnusedSets | `bool` | true | 剥离未使用的选择集 |
| ExtraSets | `TArray<FString>` | — | 额外保留的选择集名称 |
| bStripUnusedSimFaceIntMaps | `bool` | true | 剥离未使用的面整数图 |
| bStripUnusedRenderWeightMaps | `bool` | true | 剥离未使用的渲染权重图（仅影响未 Cook 资产） |
| bCopyAllUserAttributesToSimModel | `bool` | true | 将所有用户属性传输到内部模拟模型 |

### DynamicMesh 交互节点

> 以下节点标记为 `Experimental`，用于 ClothCollection 与 GeometryFramework 的 `UDynamicMesh` 之间的交互。

#### ClothCollectionToDynamicMeshNode — 转换为 DynamicMesh

将 ClothCollection 网格转换为 DynamicMesh。输出模拟和渲染两个 DynamicMesh。

#### UpdateClothFromDynamicMeshNode — 从 DynamicMesh 更新布料

从 DynamicMesh 更新布料集合属性。支持将 DynamicMesh 的顶点位置、法线切线、UV、材质复制到渲染网格或模拟网格。

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| bCopyToRenderPositions | `bool` | false | 复制顶点位置到渲染位置 |
| bCopyToRendeNormalsAndTangents | `bool` | false | 复制法线切线到渲染法线切线 |
| bCopyUVsToRenderUVs | `bool` | false | 复制 UV 到渲染 UV |
| bCopyToRenderMaterials | `bool` | false | 复制输入材质到渲染材质 |
| bCopyToSim3DPositions | `bool` | false | 复制顶点位置到模拟 3D 位置 |
| bCopyToSimNormals | `bool` | false | 复制法线到模拟法线 |
| bCopyUVsToSim2DPositions | `bool` | false | 复制 UV 到模拟 2D 位置 |
| UVChannelIndex | `int32` | 0 | 使用的 UV 通道索引（-1 复制所有渲染 UV） |

#### ExtractWeightMapNode — 提取权重图

从 ClothCollection 中提取权重图。

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| WeightMap | `ConnectableIStringValue` | "WeightMap" | 要提取的权重图名称 |
| MeshTarget | `EChaosClothAssetWeightMapMeshTarget` | Simulation | 权重图类型（Simulation / Render） |
| bReorderForDynamicMesh | `bool` | true | 重排权重以匹配 ClothCollectionToDynamicMesh 创建的 DynamicMesh 顺序 |

#### ExtractSelectionSetNode — 提取选择集

从 ClothCollection 中提取选择集。目前仅支持 SimVertices3D 和 RenderVertices 集合。

### 选择与权重节点

#### SelectionNode — 选择节点

创建或修改布料选择集。支持从其他集合转移选择、从输入名称继承并覆盖。

| 属性 | 类型 | 说明 |
|------|------|------|
| OutputName | `ConnectableOStringValue` | 用作选择集的名称 |
| InputName | `ConnectableIStringValue` | 从此名称填充并覆盖的选择集（空则使用 OutputName） |
| SelectionOverrideType | `EChaosClothAssetSelectionOverrideType` | 覆盖方式（ReplaceAll 替换 / Modify 追加+移除） |
| Group | `FChaosClothAssetNodeSelectionGroup` | 元素类型（SimVertices3D / SimFaces / RenderVertices 等） |
| Indices | `TSet<int32>` | 选择的元素索引 |
| RemoveIndices | `TSet<int32>` | 要从输入选择中移除的索引 |
| TransferCollection | `FManagedArrayCollection` | 用于转移选择的集合 |
| SimTransferType | `EChaosClothAssetWeightMapTransferType` | 模拟网格集的转移类型 |
| TransferSelectionThreshold | `float` | 选择集到图再转回的阈值 |

#### ProceduralSelectionNode — 程序化选择

程序化生成布料选择集。

| 属性 | 类型 | 说明 |
|------|------|------|
| OutputName | `FString` | 选择集名称 |
| Group | `FChaosClothAssetNodeSelectionGroup` | 元素类型 |
| SelectionType | `EChaosClothAssetProceduralSelectionType` | 选择方式（SelectAll 全选 / Conversion 转换已有选择集） |
| ConversionInputName | `ConnectableIStringValue` | 转换模式下要转换的选择集名称 |

#### SelectionToWeightMapNode — 选择转权重图

将整数索引选择集转换为顶点权重图，可为选中和未选中顶点设置不同的值。

| 属性 | 类型 | 说明 |
|------|------|------|
| SelectionName | `FString` | 要转换的选择集名称 |
| WeightMapName | `FString` | 生成的权重图名称（空则使用选择集名称） |
| UnselectedValue | `float` | 未选中顶点的值 |
| SelectedValue | `float` | 选中顶点的值 |

#### SelectionToIntMapNode — 选择转整数图

将整数索引选择集转换为面整数图。图类型匹配选择类型。

| 属性 | 类型 | 说明 |
|------|------|------|
| SelectionName | `ConnectableIStringValue` | 要转换的选择集名称 |
| IntMapName | `ConnectableIOStringValue` | 生成的整数图名称（空则使用选择集名称） |
| bKeepExistingUnselectedValues | `bool` | 若 IntMapName 已存在，保留已有值而非覆盖 |
| UnselectedValue / SelectedValue | `int32` | 未选中/选中元素的值 |

#### WeightMapNode — 权重图节点

绘制权重图属性节点。支持从其他集合转移权重图。

| 属性 | 类型 | 说明 |
|------|------|------|
| OutputName | `ConnectableOStringValue` | 权重图属性名称 |
| InputName | `ConnectableIStringValue` | 从此名称填充并覆盖的权重图 |
| MeshTarget | `EChaosClothAssetWeightMapMeshTarget` | 权重图目标网格（Simulation / Render） |
| MapOverrideType | `EChaosClothAssetWeightMapOverrideType` | 覆盖方式 |
| TransferType | `EChaosClothAssetWeightMapTransferType` | 转移类型（通过 3D 空间映射从渲染网格转移到模拟网格） |
| TransferCollection | `FManagedArrayCollection` | 用于转移权重图的集合 |

#### WeightMapToSelectionNode — 权重图转选择

将顶点权重图转换为整数选择集。

| 属性 | 类型 | 说明 |
|------|------|------|
| WeightMapName | `FString` | 要转换的权重图名称 |
| SelectionName | `FString` | 生成的选择集名称（空则使用权重图名称） |
| SelectionType | `EChaosClothAssetWeightMapConvertableSelectionType` | 选择类型（SimVertices2D / SimVertices3D / SimFaces） |
| SelectionThreshold | `float` | 权重值超过此阈值的顶点将被选中 |

#### AddStitchNode — 缝合节点

将一组顶点"缝合"在一起，创建布料接缝（Seam）或约束（Constraint）。

| 属性 | 类型 | 说明 |
|------|------|------|
| MergeToSingleVertexSelection | `ConnectableIStringValue` | 要缝合的顶点集。可以是 2D 或 3D 顶点。系统会根据拓扑顺序形成缝合链，所有顶点最终合并为单个 3D 顶点 |

**使用说明**：
- **2D vertices**：通常在 UV 空间或拓扑空间选择顶点（如布料 UV 展开上的一条缝边），系统根据拓扑顺序自动形成缝合链，常用于缝衣服的两条边。
- **3D vertices**：直接在三维空间选择一组顶点（无拓扑顺序），通常直接合并为单一顶点，用于将某块布料的若干点收拢成一个固定点（如打结、固定在某个位置）。

### 蒙皮与代理变形节点

#### ProxyDeformerNode — 代理变形器

将代理变形器信息添加到布料集合的渲染数据中。此节点仅用于选择性地将渲染网格的特定区域分配给模拟网格。

**核心规则**：
- 无 ProxyDeformer 节点 → 布料资产完全由布料驱动
- 有 ProxyDeformer 节点但无 FilterSet → 布料资产完全由骨骼蒙皮驱动
- 有 ProxyDeformer 节点且有 FilterSet → 布料资产部分布料驱动、部分骨骼蒙皮

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| SelectionFilterSets | `TArray<FChaosClothAssetSelectionFilterSet>` | — | 选择过滤器集，限制渲染顶点选择到模拟网格三角形选择。右键 AddOptionPin 可添加更多集合 |
| bUseMultipleInfluences | `bool` | false | 是否使用多个模拟网格三角形影响渲染顶点位置 |
| InfluenceRadius | `float` | — | 搜索影响渲染顶点的模拟网格三角形的半径（SkinningKernelRadius） |
| bPreserveRenderTangents | `bool` | true | 生成代理变形器数据时是否包含渲染切线 |

每个 SelectionFilterSet 包含两个选择：渲染网格选择（RenderSelection，默认 RenderVertices）和模拟网格选择（SimSelection，默认 SimFaces）。

> **性能注意**：ProxyDeformer 节点评估通常比默认代理变形器慢，应尽早放在图中以避免重复计算。若需平滑过渡，可在 MaxDistanceConfig 节点后放置 SkinningBlend 节点。

#### ApplyProxyDeformerNode — 应用代理变形器

更新渲染网格，应用已存在的代理变形器数据。当 Sim Mesh 在代理变形器数据计算后发生变化时使用此节点重新同步渲染网格。

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| bIgnoreSkinningBlendWeights | `bool` | false | 忽略蒙皮混合权重（对所有点应用代理变形） |

#### TransferSkinWeightsNode — 传递蒙皮权重

将骨骼网格的蒙皮权重传递到布料集合的模拟网格和/或渲染网格。

| 属性 | 类型 | 说明 |
|------|------|------|
| TargetMeshType | `EChaosClothAssetTransferTargetMeshType` | 目标网格（Sim & Render / Sim / Render） |
| RenderMeshSourceType | `EChaosClothAssetTransferRenderMeshSource` | 渲染网格传递源（SkeletalMesh / SimulationMesh） |
| SkeletalMesh | `USkeletalMesh*` | 要传递权重的骨骼网格 |
| LodIndex | `int32` | 骨骼网格 LOD |
| Transform | `FTransform` | 骨骼网格与布料资产之间的相对变换 |
| TransferMethod | `EChaosClothAssetTransferSkinWeightsMethod` | 传递算法（ClosestPointOnSurface / InpaintWeights） |
| RadiusPercentage | `double` | InpaintWeights 方法的搜索半径百分比（边界框对角线） |
| NormalThreshold | `double` | InpaintWeights 方法的法线最大角度差（度） |
| LayeredMeshSupport | `bool` | 对分层网格支持（翻转法线重试） |
| NumSmoothingIterations | `int32` | 自动计算权重的顶点的平滑迭代次数 |
| SmoothingStrength | `float` | 每次平滑迭代的强度 |
| MaxNumInfluences | `EChaosClothAssetMaxNumInfluences` | 每顶点最大骨骼影响数（4 / 8 / 12） |

**传递方法对比**：
- **ClosestPointOnSurface**：对目标网格每个顶点，找到源网格表面最近点并复制其权重。快速但精度较低。
- **InpaintWeights**：先找最近点，若位置在搜索半径内且法线差小于阈值则直接复制；否则通过平滑插值自动计算权重。精度更高但更慢。

#### SkinningBlendNode — 蒙皮混合

从 ProxyDeformer 映射数据初始化 `RenderDeformerSkinningBlend` 权重图。权重图用于布料渲染着色器决定蒙皮与模拟点之间的混合量：0=完全布料驱动，1=完全蒙皮驱动。

| 属性 | 类型 | 说明 |
|------|------|------|
| KinematicVertices3D | `ConnectableIStringValue` | 运动学顶点选择集名称。必须为 SimVertices2D/3D 或 SimFaces 类型。通常来自 MaxDistanceConfig 节点 |
| bUseSmoothTransition | `bool` | 是否创建平滑过渡权重图，消除布料驱动与蒙皮驱动区域间的可见台阶 |

> 前置条件：使用此节点前，输入 ClothCollection 必须已存在 ProxyDeformer 映射数据。

#### BindToRootBoneNode — 绑定到根骨

将整个网格绑定到当前骨架集合的单一根骨骼。

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| bBindSimMesh | `bool` | true | 是否绑定模拟网格 |
| bBindRenderMesh | `bool` | true | 是否绑定渲染网格 |

#### SetPhysicsAssetNode — 设置物理资产

替换当前用于与模拟网格碰撞的物理资产。

| 属性 | 类型 | 说明 |
|------|------|------|
| PhysicsAsset | `UPhysicsAsset*` | 要分配的物理资产 |

#### GenerateSimMorphTargetNode — 生成模拟形变目标

从布料集合的模拟网格（需匹配拓扑）生成模拟形变目标。

| 属性 | 类型 | 说明 |
|------|------|------|
| MorphTargetCollection | `FManagedArrayCollection` | 生成形变目标的集合 |
| MorphTargetName | `FString` | 形变目标名称 |
| bGenerateNormalDeltas | `bool` | 是否生成法线增量 |

#### SimAccessoryMeshNode — 模拟附件网格

通过将布料集合转换为附件网格并附加到已有布料集合，添加模拟附件网格。未匹配的顶点使用已有布料集合的模拟网格数据填充。

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| SimAccessoryMeshCollection | `FManagedArrayCollection` | — | 附件网格集合 |
| AccessoryMeshName | `FString` | "AccessoryMesh" | 附件网格名称 |
| bUseSimImportVertexID | `bool` | true | 使用 SimImportVertexID 匹配顶点 |

### 体型适配节点

> 以下节点标记为 `Experimental`，用于 ChaosOutfitAsset 的可缩放服装功能。

#### ApplyResizingNode — 应用缩放

为给定目标网格应用缩放，实现服装尺寸适配。通过 RBF（径向基函数）插值实现平滑的顶点移动，而非简单线性缩放。

| 属性 | 类型 | 说明 |
|------|------|------|
| TargetSkeletalMesh | `USkeletalMesh*` | 目标网格（必须与生成插值数据的源网格顶点匹配） |
| SkeletalMeshLODIndex | `int32` | 源/目标网格 LOD |
| InterpolationData | `FMeshResizingRBFInterpolationData` | 预计算的 RBF 插值数据 |
| bForceApplyToRenderMesh | `bool` | 强制应用到渲染网格（否则有模拟网格时只缩放模拟网格） |
| SourceSkeletalMesh | `USkeletalMesh*` | 源网格（用于自定义区域缩放） |
| bSkipCustomRegionResizing | `bool` | 跳过自定义区域缩放数据 |
| bSavePreResizedSimPosition3D | `bool` | 保存缩放前的 3D 位置，用于缩放 XPBD 各向异性拉伸约束的 2D 静止长度。使用此项需在 SimulationStretchConfig 中设置：Use 3d Rest Lengths=false, Solver=XPBD, Distribution=Anisotropic |

#### CustomRegionResizingNode — 自定义区域缩放

为 ChaosOutfitAsset 的可缩放服装添加自定义区域缩放数据。

| 属性 | 类型 | 说明 |
|------|------|------|
| InputGroupData | `TArray<FChaosClothAssetCustomRegionResizingInput>` | 输入自定义区域数据 |
| SimCustomResizingBlendName | `FString` | 生成的模拟网格权重图名称（0=传统缩放，1=自定义区域缩放） |
| RenderCustomResizingBlend | `FString` | 生成的渲染网格权重图名称 |

#### EnableUVResizingNode — 启用 UV 缩放

启用 ChaosOutfitAsset 可缩放服装使用的 UV 缩放。此节点无自定义属性，仅继承基类配置。

### 模拟配置节点

所有模拟配置节点继承自 `FChaosClothAssetSimulationBaseConfigNode`，共享 `Collection` 输入/输出通道和 `bWarnDuplicateProperty` 属性。各节点通过 `AddProperties()` 虚函数将属性写入 ClothCollection，支持运行时通过 Cloth Interactor 动态修改。

#### SimulationDefaultConfigNode — 默认配置

以骨骼网格布料编辑器格式添加默认模拟属性。用于兼容旧版 `UChaosClothConfig` 工作流。

| 属性 | 类型 | 说明 |
|------|------|------|
| SimulationConfig | `UChaosClothConfig*` | 布料模拟属性（Instanced） |
| SharedSimulationConfig | `UChaosClothSharedSimConfig*` | 共享模拟属性（Instanced） |

#### SimulationSolverConfigNode — 求解器配置

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| NumIterations | `int32` | 1 | 60fps 下的求解器迭代次数。值越高约束越硬、收敛越好，但 CPU 开销越大 |
| MaxNumIterations | `int32` | 6 | 最大迭代次数上限。帧率低于 60fps 时使用 |
| NumSubsteps | `ImportedIntValue` | (默认值) | 求解器子步数。提高碰撞输入精度和约束分辨率，但增加 CPU 开销 |
| bEnableDynamicSubstepping | `bool` | false | 启用动态子步 |
| DynamicSubstepDeltaTime | `float` | 16.67 | 基于目标子步 delta 时间（毫秒）选择子步数 |
| bEnableNumSelfCollisionSubsteps | `bool` | false | 启用单独的自碰撞子步数 |
| NumSelfCollisionSubsteps | `int32` | 1 | 自碰撞子步数（实际值钳制到 [1, NumSubsteps]） |

#### SimulationGravityConfigNode — 重力配置

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| bUseGravityOverride | `bool` | false | 使用配置重力值而非世界重力 |
| GravityScale | `WeightedValue` | (1,1) | 应用于世界重力的缩放因子（不影响 Override） |
| GravityOverride | `ImportedVectorValue` | (0,0,-980) | 重力加速度向量 [cm/s²] |

#### SimulationAerodynamicsConfigNode — 空气动力学配置

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| bUsePointBasedWindModel | `bool` | false | 使用已废弃的 Legacy 点基风模型。禁用气动精确风模型和水体交互 |
| FluidDensity | `float` | 1.225 | 介质密度（kg/m³，空气约 1.225） |
| WindVelocitySpace | `EChaosSoftsSimulationSpace` | WorldSpace | 风速指定空间 |
| WindVelocity | `FVector3f` | (0,0,0) | 固定风速 [m/s]，参考：阵风 > 8m/s |
| TurbulenceRatio | `float` | 1.0 | 湍流力比例（湍流 ~v²，层流 ~v） |
| Drag | `WeightedValue` | (0.035,1) | 阻力系数。启用 Outer Drag 时作为 Inner Drag |
| OuterDrag | `WeightedValue` | (0.035,1) | 空气速度逆法线方向的阻力系数 |
| Lift | `WeightedValue` | (0.035,1) | 升力系数。启用 Outer Lift 时作为 Inner Lift |
| OuterLift | `WeightedValue` | (0.035,1) | 空气速度逆法线方向的升力系数 |
| bUseWithWaterBodies | `bool` | false | 布料没入水中时使用阻力和浮力 |
| ClothDensityInWater | `float` | 1000 | 水中浮力计算的布料密度（kg/m³） |
| WaterDensity | `float` | 1000 | 水的密度（kg/m³） |
| WaterTurbulenceRatio | `float` | 0 | 水中湍流力比例（0 适合水） |

#### SimulationMassConfigNode — 质量配置

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| MassMode | `EClothMassMode` | Density | 质量模式（UniformMass / TotalMass / Density） |
| UniformMass | `WeightedValueNonAnimatable` | 0.00015 | Uniform Mass 模式下的每粒子质量 |
| TotalMass | `float` | 0.5 | TotalMass 模式下的总质量（均分到所有粒子） |
| Density | `WeightedValueNonAnimatable` | 0.35 | Density 模式下的质量密度（kg/m²） |
| MinPerParticleMass | `float` | 0.0001 | 粒子质量最小值钳制 |

#### SimulationDampingConfigNode — 阻尼配置

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| DampingCoefficient | `WeightedValue` | 0.01 | 全局速度阻尼（点阻尼），改善稳定性但可能导致整体减速 |
| LocalDampingSpace | `EChaosSoftsLocalDampingSpace` | CenterOfMass | 局部阻尼计算空间 |
| LocalDampingLinearCoefficient | `float` | 0 | 局部线性阻尼，阻尼粒子速度与全局线性运动的偏差 |
| LocalDampingAngularCoefficient | `float` | 0 | 局部角阻尼，阻尼粒子速度与全局角运动的偏差 |

#### SimulationCollisionConfigNode — 碰撞配置

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| CollisionThickness | `ImportedFloatValue` | (默认值) | 碰撞形状的附加厚度 |
| FrictionCoefficient | `WeightedValue` | (默认值) | 布料-碰撞物摩擦系数（仅 SkinnedTriangleMesh 使用加权值） |
| ClothCollisionThickness | `WeightedValue` | (默认值) | 布料与碰撞形状碰撞时的附加厚度 |
| bEnableSimpleColliders | `bool` | true | 启用简单碰撞体（胶囊体、凸包、球体、盒体） |
| bUsePlanarConstraintForSimpleColliders | `bool` | false | 对简单碰撞体使用平面约束（更便宜但精度较低） |
| bEnableComplexColliders | `bool` | true | 启用复杂碰撞体（SkinnedLevelSet、MLLevelSet） |
| bUsePlanarConstraintForComplexColliders | `bool` | true | 对复杂碰撞体使用平面约束 |
| bEnableSkinnedTriangleMeshCollisions | `bool` | true | 启用骨骼三角形网格碰撞体 |
| bUseSelfCollisionSubstepsForSkinnedTriangleMeshes | `bool` | true | 使用自碰撞子步数控制骨骼三角形网格碰撞更新 |
| bUseCCD | `bool` | false | 使用连续碰撞检测防止快速运动粒子穿模。对性能有负面影响 |
| InnerCollisionThickness | `WeightedValueNonAnimatable` | (0,0) | 实验性：仅粒子穿透超过内部厚度值时运行 CCD 代码路径 |

#### SimulationMaxDistanceConfigNode — 最大距离配置

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| MaxDistance | `WeightedValue` | (0,100) | 模拟粒子到其动画蒙皮位置的最大距离。值为 0 的粒子变为运动学体 |
| InKinematic | `ConnectableIStringValue` | "" | 无论 MaxDistance 值如何都设为运动学的 SimVertices3D 选择集 |
| KinematicVertices3D | `FString` | (输出) | 运动学顶点集名称（InKinematic 与低于阈值的顶点的并集） |

#### SimulationBackstopConfigNode — 后挡板配置

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| BackstopDistance | `WeightedValue` | (0,100) | 后挡板碰撞球到粒子蒙皮位置的距离（沿法线，可正可负） |
| BackstopRadius | `WeightedValue` | (0,100) | 后挡板碰撞球半径 |
| BackstopMeshName | `ConnectableIStringValue` | — | 用作后挡板网格的附件网格名称（空则使用默认动画网格） |

#### SimulationAnimDriveConfigNode — 动画驱动配置

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| AnimDriveStiffness | `WeightedValue` | (0,1) | 驱动布料向动画蒙皮位置移动的约束强度 |
| AnimDriveDamping | `WeightedValue` | (0,1) | 动画驱动阻尼量 |

#### SimulationStretchConfigNode — 拉伸配置

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| bStretchUse3dRestLengths | `bool` | true | 使用 3D 披覆空间作为静止长度（false 使用 2D 模式空间） |
| SolverType | `EChaosClothAssetConstraintSolverType` | PBD | 约束求解器类型（XPBD / PBD） |
| DistributionType | `EChaosClothAssetConstraintDistributionType` | Isotropic | 约束分布类型（Anisotropic / Isotropic），XPBD 时可用 |
| bAddAreaConstraint | `bool` | true | 添加面积约束（Isotropic 分布时） |
| StretchStiffnessWarp | `WeightedValue` | (100,100) | Warp（垂直）方向拉伸刚度（Anisotropic+XPBD） |
| StretchStiffnessWeft | `WeightedValue` | (100,100) | Weft（水平）方向拉伸刚度 |
| StretchStiffnessBias | `WeightedValue` | (100,100) | Bias（对角）方向拉伸刚度 |
| StretchAnisoDamping | `WeightedValue` | (1,1) | 各向异性拉伸阻尼（相对临界阻尼） |
| StretchStiffness | `WeightedValue` | (1,1) | 拉伸刚度（Isotropic 或 PBD，PBD 内部钳制到 [0,1]） |
| StretchDamping | `WeightedValue` | (1,1) | 拉伸阻尼（XPBD+Isotropic） |
| StretchWarpScale | `WeightedValue` | (1,1) | Warp 方向静止拉伸缩放 |
| StretchWeftScale | `WeightedValue` | (1,1) | Weft 方向静止拉伸缩放 |
| AreaStiffness | `WeightedValue` | (1,1) | 面积保持约束的刚度 |

#### SimulationBendingConfigNode — 弯曲配置

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| RestAngleType | `EChaosClothAssetRestAngleConstructionType` | Use3DRestAngles | 静止角度计算方式（Use3DRestAngles / FlatnessRatio / RestAngle） |
| FlatnessRatio | `WeightedValueNonAnimatable` | (0,0) | 0=完全平坦 vs 3D 静止角度的比值（0=Use3DRestAngles，1=静止角度为0） |
| RestAngle | `WeightedValueNonAnimatable` | (0,0) | 显式静止角度值（度，0=平坦，正=远离法线折叠，负=朝法线折叠） |
| SolverType | `EChaosClothAssetConstraintSolverType` | PBD | 求解器类型 |
| DistributionType | `EChaosClothAssetConstraintDistributionType` | Isotropic | 分布类型 |
| ConstraintType | `EChaosClothAssetBendingConstraintType` | HingeAngles | 约束方法（HingeAngles 精确角度 / FacesSpring 对角弹簧） |
| BendingStiffnessWarp/Weft/Bias | `WeightedValue` | (100,100) | 各向异性弯曲刚度（Anisotropic+XPBD） |
| BendingAnisoDamping | `WeightedValue` | (1,1) | 各向异性弯曲阻尼 |
| AnisoBucklingRatio | `WeightedValue` | (0.5,0.5) | 各向异性屈曲比 |
| BucklingStiffnessWarp/Weft/Bias | `WeightedValue` | (50,50) | 各向异性屈曲刚度 |
| BendingStiffness | `WeightedValue` | (1,1) | 弯曲刚度（Isotropic 或 PBD） |
| BendingDamping | `WeightedValue` | (1,1) | 弯曲阻尼（XPBD+Isotropic） |
| BucklingStiffness | `WeightedValue` | (0.9,0.9) | 屈曲刚度（通常小于弯曲刚度） |
| BucklingRatio | `WeightedValue` | (0.5,0.5) | 屈曲比 |

#### SimulationStretchOverrideConfigNode — 拉伸覆盖配置

实验性节点，用于覆盖已有拉伸约束属性。每个属性可选择 `None`（不覆盖）、`Override`（替换）或 `Multiply`（乘以）模式。可覆盖：StretchUse3dRestLengths、StretchStiffness（含各向异性 Warp/Weft/Bias）、StretchDamping、WarpScale、WeftScale。

#### SimulationBendingOverrideConfigNode — 弯曲覆盖配置

实验性节点，用于覆盖已有弯曲约束属性。可覆盖：FlatnessRatio、BendingStiffness（含各向异性 Warp/Weft/Bias 和 Buckling）、BucklingRatio、BucklingStiffness（含各向异性）、BendingDamping。支持 `bApplyUniformBendingStiffnessOverride`（统一应用到三个方向）和 `bApplyBendingStiffnessOverrideToBuckling`（同时应用到屈曲刚度）。

#### SimulationPressureConfigNode — 压力配置

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| Pressure | `WeightedValue` | (0,1) | 法线方向的压力强度（负值推向背面） |

#### SimulationSelfCollisionConfigNode — 自碰撞配置

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| bUseSelfCollisions | `bool` | true | 启用自碰撞 |
| SelfCollisionThickness | `WeightedValue` | (默认值) | 自碰撞每侧偏移（总厚度=2x此值） |
| SelfCollisionStiffness | `float` | 0.5 | 自碰撞弹簧刚度 |
| SelfCollisionFriction | `ImportedFloatValue` | (默认值) | 布料-布料摩擦系数 |
| SelfCollisionDisableNeighborDistance | `int32` | 5 | 禁用邻居碰撞环距离 |
| SelfCollisionLayers | `ConnectableIStringValue` | "SelfCollisionLayers" | 自碰撞层面图（-1=正常碰撞，高层数保持在低层数外侧） |
| SelfCollisionDisabledFaces | `ConnectableIStringValue` | "SelfCollisionDisabledFaces" | 不自碰撞的面选择集 |
| bUseSelfIntersections | `bool` | true | 启用自交叉修复（开销较大） |
| bUseGlobalIntersectionAnalysis | `bool` | true | 全局交叉分析确定碰撞弹簧正确法线 |
| bUseContourMinimization | `bool` | true | 时间步开始时进行轮廓最小化步骤 |
| NumContourMinimizationPostSteps | `int32` | 0 | 时间步后轮廓最小化步骤数（非常昂贵） |
| bUseGlobalPostStepContours | `bool` | true | 后步骤轮廓最小化使用全局轮廓梯度 |

#### SimulationSelfCollisionSpheresConfigNode — 自碰撞球体配置

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| SelfCollisionSphereRadius | `float` | 0.5 | 每顶点自碰撞球体半径 |
| SelfCollisionSphereStiffness | `float` | 1.0 | 自碰撞球体弹簧刚度 |
| SelfCollisionSphereRadiusCullMultiplier | `float` | 1.0 | 球体剔除乘数（基于 Radius * CullMultiplier） |
| SelfCollisionSphereSetName | `FString` | (输出) | 未剔除顶点生成的碰撞球体选择集名称 |

#### SimulationVelocityScaleConfigNode — 速度缩放配置

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| VelocityScaleSpace | `EChaosSoftsSimulationSpace` | ReferenceBoneSpace | 速度属性评估空间 |
| LinearVelocityScale | `FVector3f` | (0.75,0.75,0.75) | 参考骨骼到局部布料空间的线性速度量 |
| MaxLinearVelocity | `FVector3f` | (1000,1000,1000) | 最大线性速度 |
| MaxLinearAcceleration | `FVector3f` | (60000,60000,60000) | 最大线性加速度 |
| AngularVelocityScale | `float` | 0.75 | 参考骨骼到局部布料空间的角速度量 |
| MaxAngularVelocity | `float` | 200 | 最大角速度 |
| MaxAngularAcceleration | `float` | 12000 | 最大角加速度 |
| MaxVelocityScale | `float` | 1.0 | 线性和角速度缩放钳制 |
| FictitiousForcesModel | `EChaosClothingSimulationSolverFictitiousForcesModel` | FullScale | 虚拟力模型（None / Legacy / FullScale） |
| FictitiousAngularScale | `float` | 1.0 | 虚拟力角速度比例（0=无离心力，1=完全离心力，2=过驱动） |

#### SimulationMorphTargetConfigNode — 形变目标配置

| 属性 | 类型 | 说明 |
|------|------|------|
| ActiveMorphTarget.Name | `FString` | 活动的模拟形变目标名称 |
| ActiveMorphTarget.Weight | `float` | 形变目标权重 |

#### SimulationResolveExtremeDeformationConfigNode — 极端形变修复配置

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| InputSelection | `ConnectableIStringValue` | "InputSelection" | 检查极端形变的顶点选择集 |
| ExtremeDeformationEdgeRatioThreshold | `float` | 5.0 | 边形变超过此阈值时触发位置重置 |
| ExtremeDeformationVertexSelection | `FString` | (输出) | 极端形变顶点集名称 |

#### SimulationClothVertexFaceSpringConfigNode — 顶点-面弹簧配置

实验性节点，用于创建顶点-面约束并设置其模拟属性。

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| bAppendToExisting | `bool` | false | 追加到已有约束集 |
| bUseTetRepulsionConstraints | `bool` | false | 作为四面体排斥约束而非弹簧约束 |
| VertexFaceSpringExtensionStiffness | `FVector2f` | (100,100) | 拉伸刚度（弹簧长度大于静止长度时） |
| VertexFaceSpringCompressionStiffness | `FVector2f` | (100,100) | 压缩刚度（弹簧长度小于静止长度时） |
| VertexFaceSpringDamping | `FVector2f` | (0,0) | 阻尼（相对临界阻尼） |
| VertexFaceRepulsionStiffness | `float` | 0.5 | 排斥约束刚度 |
| VertexFaceMaxRepulsionIters | `int32` | 1 | 每求解器迭代最大排斥迭代数 |
| ConstructionSets | `TArray<...>` | — | 程序化生成约束的构造数据 |
| bUseThicknessMap | `bool` | false | 使用厚度图而非当前静止集合状态确定静止长度 |
| Thickness | `WeightedValue` | (0.5,0.5) | 静止长度计算的厚度 |
| RestLengthScale | `float` | 1.0 | 静止长度缩放 |

**构造方法**（`EChaosClothAssetClothVertexFaceSpringConstructionMethod`）：
- `SourceToClosestTarget`：每个源点连接最近的目标点
- `SourceToRayIntersectionTarget`：每个源点沿法线方向射线检测
- `AllWithinRadius`：半径内所有目标点连接
- `Tetrahedralize`：创建四面体网格并查找对应面-顶点对

#### SimulationClothVertexSpringConfigNode — 顶点-顶点弹簧配置

实验性节点，用于创建顶点-顶点约束并设置其模拟属性。

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| bAppendToExisting | `bool` | false | 追加到已有约束集 |
| VertexSpringExtensionStiffness | `FVector2f` | (100,100) | 拉伸刚度 |
| VertexSpringCompressionStiffness | `FVector2f` | (100,100) | 压缩刚度 |
| VertexSpringDamping | `FVector2f` | (0,0) | 阻尼 |
| ConstructionSets | `TArray<...>` | — | 程序化生成约束的构造数据 |
| RestLengthScale | `float` | 1.0 | 静止长度缩放 |

**构造方法**（`EChaosClothAssetClothVertexSpringConstructionMethod`）：
- `SourceToClosestTarget`：每个源点连接最近目标点
- `ClosestSourceToClosestTarget`：双向最近连接
- `AllSourceToAllTargets`：所有源点连接所有目标点

---

## 附录：Dataflow 节点分类索引

| 类别 | 节点 |
|------|------|
| 导入 | ImportNode, SkeletalMeshImportNode, StaticMeshImportNode, ImportSimulationCacheNode |
| 终端 | TerminalNode |
| 网格操作 | RemeshNode, RecalculateNormalsNode, ReverseNormalsNode, TransformPositionsNode, TransformUVsNode, BlendVerticesNode, CopySimulationToRenderMeshNode, DeleteElementNode, StripUserAttributesNode |
| DynamicMesh | ClothCollectionToDynamicMeshNode, UpdateClothFromDynamicMeshNode, ExtractWeightMapNode, ExtractSelectionSetNode |
| 选择/权重 | SelectionNode, ProceduralSelectionNode, SelectionToWeightMapNode, SelectionToIntMapNode, WeightMapNode, WeightMapToSelectionNode, AddStitchNode |
| 蒙皮/代理 | ProxyDeformerNode, ApplyProxyDeformerNode, TransferSkinWeightsNode, SkinningBlendNode, BindToRootBoneNode, SetPhysicsAssetNode, GenerateSimMorphTargetNode, SimAccessoryMeshNode |
| 体型适配 | ApplyResizingNode, CustomRegionResizingNode, EnableUVResizingNode |
| 模拟配置 | SimulationDefaultConfigNode, SimulationSolverConfigNode, SimulationGravityConfigNode, SimulationAerodynamicsConfigNode, SimulationMassConfigNode, SimulationDampingConfigNode, SimulationCollisionConfigNode, SimulationMaxDistanceConfigNode, SimulationBackstopConfigNode, SimulationAnimDriveConfigNode, SimulationStretchConfigNode, SimulationBendingConfigNode, SimulationStretchOverrideConfigNode, SimulationBendingOverrideConfigNode, SimulationPressureConfigNode, SimulationSelfCollisionConfigNode, SimulationSelfCollisionSpheresConfigNode, SimulationVelocityScaleConfigNode, SimulationMorphTargetConfigNode, SimulationResolveExtremeDeformationConfigNode, SimulationClothVertexFaceSpringConfigNode, SimulationClothVertexSpringConfigNode |

## 延伸查阅

- [Chaos Cloth：架构、约束与资产](./chaos-cloth.md)
