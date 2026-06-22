import type { TermDefinition } from './dictionary.js';

export const blenderTerms: TermDefinition[] = [
  {
    term: 'mesh',
    domain: 'blender',
    l1_concept: '3D 网格模型，由顶点、边、面组成的几何数据。',
    l2_usage: '创建基础几何体（立方体、球体、圆柱体）或导入外部模型。',
    l3_parameters: '包含 vertices[], edges[], faces[]。可添加 modifier 进行非破坏性编辑。',
    l4_principle: 'Mesh 数据存储在 bpy.data.meshes 中，Object 是 Mesh 的容器。一个 Mesh 可被多个 Object 引用。',
  },
  {
    term: 'vertex',
    domain: 'blender',
    l1_concept: '3D 空间中的一个点，是网格的最基本组成单元。',
    l2_usage: '顶点定义了模型的形状。移动/缩放顶点改变模型外观。',
    l3_parameters: '属性: co (坐标), normal (法线), group (顶点组权重)。',
    l4_principle: '顶点在内存中以 numpy 数组存储，支持 SIMD 加速变换运算。',
  },
  {
    term: 'edge',
    domain: 'blender',
    l1_concept: '连接两个顶点的线段。',
    l2_usage: '边定义了面的边界。选择边可以进行环切、倒角等操作。',
    l3_parameters: '属性: vertices (两个顶点索引), crease (折痕权重), bevel_weight。',
    l4_principle: '边是拓扑结构的一部分，影响细分曲面和法线计算。',
  },
  {
    term: 'face',
    domain: 'blender',
    l1_concept: '由三条或更多边围成的多边形表面。',
    l2_usage: '面定义了模型的可见表面。挤出面可以创建新几何体。',
    l3_parameters: '属性: vertices (顶点索引列表), normal (面法线), material_index。',
    l4_principle: '渲染时面被三角化为两个三角形。四边面在动画中变形更自然。',
  },
  {
    term: 'object',
    domain: 'blender',
    l1_concept: '场景中的实体，包含变换数据（位置、旋转、缩放）和数据块引用。',
    l2_usage: 'Object 是场景树中的节点。可以是 Mesh、Camera、Light、Armature 等类型。',
    l3_parameters: '属性: location, rotation_euler, scale, parent, children, data。',
    l4_principle: 'Object 和 Data 分离设计：多个 Object 可以共享同一 Data (实例化)。',
  },
  {
    term: 'material',
    domain: 'blender',
    l1_concept: '定义物体表面外观的属性集合，包含颜色、粗糙度、金属度等。',
    l2_usage: '材质决定了物体在渲染时的视觉效果。支持 PBR (物理渲染) 工作流。',
    l3_parameters: '属性: base_color, metallic, roughness, alpha, emission。节点系统支持自定义。',
    l4_principle: '材质使用节点图 (Shader Editor) 组合，输出到 Principled BSDF 或自定义 shader。',
  },
  {
    term: 'texture',
    domain: 'blender',
    l1_concept: '2D 或 3D 图像数据，映射到材质表面提供颜色、凹凸等细节。',
    l2_usage: '纹理可以是程序化生成（噪波、渐变）或图像文件（jpg、png、exr）。',
    l3_parameters: '类型: Image, Noise, Voronoi, Musgrave, Gradient, Checker。UV 映射控制。',
    l4_principle: '纹理坐标通过 UV 展开或投射获得。UDIM 支持多瓦片高分辨率纹理。',
  },
  {
    term: 'modifier',
    domain: 'blender',
    l1_concept: '非破坏性编辑工具，按栈顺序依次应用到网格数据。',
    l2_usage: '常用修改器：Subdivision Surface（细分）、Mirror（镜像）、Array（阵列）、Boolean（布尔）。',
    l3_parameters: '属性: type, show_viewport, show_render, show_in_editmode。',
    l4_principle: '修改器栈从上到下依次执行。Apply 后结果固化到 mesh，不 Apply 则保持可编辑。',
  },
  {
    term: 'scene',
    domain: 'blender',
    l1_concept: 'Blender 文件中的一个独立工作空间，包含对象集合、世界设置、渲染配置。',
    l2_usage: '一个 .blend 文件可包含多个场景。场景之间可以共享数据。',
    l3_parameters: '属性: objects, camera, world, render, frame_start, frame_end。',
    l4_principle: '场景是 bpy.context.scene 指向的当前活动场景。集合 (Collection) 管理对象分组。',
  },
  {
    term: 'camera',
    domain: 'blender',
    l1_concept: '定义渲染视角和参数的对象。',
    l2_usage: '相机决定渲染输出的视角。设置焦距、景深、裁剪距离等参数。',
    l3_parameters: '属性: type (PERSP/ORTHO/PANO), lens (焦距), clip_start, clip_end, dof。',
    l4_principle: '渲染时使用 camera 的变换矩阵和投影矩阵计算光线方向。',
  },
  {
    term: 'light',
    domain: 'blender',
    l1_concept: '场景中发射光线的物体，照亮其他对象。',
    l2_usage: '灯光类型：Point（点光）、Sun（太阳光）、Spot（聚光灯）、Area（面光）。',
    l3_parameters: '属性: type, energy (强度), color, size, shadow_soft_size。',
    l4_principle: 'Cycles 使用路径追踪计算光照；Eevee 使用屏幕空间技术近似。',
  },
  {
    term: 'render',
    domain: 'blender',
    l1_concept: '将 3D 场景转换为 2D 图像的过程。',
    l2_usage: '渲染引擎：Cycles (物理精确) 和 Eevee (实时预览)。',
    l3_parameters: '属性: engine, resolution_x/y, samples, file_format, output_path。',
    l4_principle: 'Cycles 使用双向路径追踪 (BDPT)；Eevee 使用延迟渲染 + 屏幕空间反射。',
  },
  {
    term: 'shader',
    domain: 'blender',
    l1_concept: '计算表面颜色和光照响应的程序。',
    l2_usage: 'Shader Editor 中用节点图组合 BSDF、纹理、数学运算。',
    l3_parameters: 'Principled BSDF 是通用 shader，参数覆盖大多数材质需求。',
    l4_principle: 'Shader 在 GPU 上执行，每个像素独立计算。GLSL (Eevee) 或 OSL (Cycles)。',
  },
  {
    term: 'uv',
    domain: 'blender',
    l1_concept: '将 3D 表面展开到 2D 平面的坐标映射。',
    l2_usage: 'UV 展开后可以将 2D 纹理精确贴到 3D 表面。',
    l3_parameters: 'UV Editor 中编辑。自动展开 (Smart UV Project) 或手动标记缝合边。',
    l4_principle: 'UV 坐标存储在 mesh.loops 中，每个面循环 (loop) 有独立的 UV 坐标。',
  },
  {
    term: 'normal',
    domain: 'blender',
    l1_concept: '垂直于表面的方向向量，决定光照计算和面的朝向。',
    l2_usage: '法线方向影响面是否可见（背面剔除）和光照强度。',
    l3_parameters: '类型: face normal, vertex normal, custom normal。',
    l4_principle: '法线通过叉积计算。平滑着色时顶点法线是相邻面法线的加权平均。',
  },
  {
    term: 'transform',
    domain: 'blender',
    l1_concept: '对对象或元素进行移动、旋转、缩放的操作。',
    l2_usage: 'G (移动)、R (旋转)、S (缩放) 是最常用的操作。',
    l3_parameters: '变换基于 pivot point 和 orientation。约束轴向 (X/Y/Z)。',
    l4_principle: '变换矩阵 = Translation × Rotation × Scale (TRS)。应用后更新 object.matrix_world。',
  },
  {
    term: 'keyframe',
    domain: 'blender',
    l1_concept: '在特定时间点记录属性值，用于创建动画。',
    l2_usage: '在时间线上插入关键帧，Blender 自动插值中间帧。',
    l3_parameters: '属性: frame, value, interpolation (linear/bezier/constant)。',
    l4_principle: 'FCurve 存储关键帧数据。插值器根据类型计算中间值。',
  },
  {
    term: 'armature',
    domain: 'blender',
    l1_concept: '骨骼系统，用于角色绑定和动画。',
    l2_usage: 'Armature 对象包含骨骼层级。Mesh 通过顶点组绑定到骨骼。',
    l3_parameters: '属性: bones[], pose_bones[], edit_bones[]。',
    l4_principle: '正向运动学 (FK) 逐级计算；逆向运动学 (IK) 从目标反推。',
  },
  {
    term: 'particle',
    domain: 'blender',
    l1_concept: '粒子系统，用于创建毛发、雨雪、火焰等效果。',
    l2_usage: '粒子类型：Emitter（发射器）和 Hair（毛发）。',
    l3_parameters: '属性: count, lifetime, velocity, physics_type。',
    l4_principle: '粒子使用牛顿力学模拟。GPU 加速在 Cycles 中支持毛发渲染。',
  },
  {
    term: 'physics',
    domain: 'blender',
    l1_concept: '物理模拟系统，包括刚体、柔体、流体、布料等。',
    l2_usage: '为对象添加物理模拟，实现真实物理行为。',
    l3_parameters: '类型: Rigid Body, Soft Body, Fluid, Cloth, Smoke, Force Field。',
    l4_principle: '物理模拟在独立线程运行。使用 Bullet (刚体) 和 Mantaflow (流体) 引擎。',
  },
  {
    term: 'constraint',
    domain: 'blender',
    l1_concept: '限制对象或骨骼变换的规则。',
    l2_usage: '常用约束: Track To (朝向目标), Copy Location (复制位置), IK (逆运动学)。',
    l3_parameters: '属性: type, target, influence (0-1), space (world/local)。',
    l4_principle: '约束在变换计算后应用，按栈顺序叠加。Influence 控制混合权重。',
  },
  {
    term: 'collection',
    domain: 'blender',
    l1_concept: '对象的逻辑分组，替代旧版的 Layer 系统。',
    l2_usage: '集合用于组织场景、控制可见性、管理实例化。',
    l3_parameters: '属性: objects, children, hide_viewport, hide_render。',
    l4_principle: '集合是树形结构。场景根集合包含所有顶层集合。',
  },
];

export function lookupBlenderTerm(term: string): TermDefinition | null {
  const normalized = term.toLowerCase().replace(/[_\s-]+/g, '');
  return blenderTerms.find((t) => t.term.toLowerCase().replace(/[_\s-]+/g, '') === normalized) ?? null;
}

export function searchBlenderTerms(query: string): TermDefinition[] {
  const normalized = query.toLowerCase();
  return blenderTerms.filter(
    (t) =>
      t.term.toLowerCase().includes(normalized) ||
      t.l1_concept.toLowerCase().includes(normalized) ||
      t.domain.toLowerCase().includes(normalized)
  );
}
