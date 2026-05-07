/**
 * 粒子系统模块 (ParticleSystem) - 优化版
 * 
 * 职责：
 * - 创建和管理粒子网格
 * - 控制粒子从中心向外扩散的运动
 * - 实现粒子的生命周期（诞生、运动、消逝）
 * - 响应时间流速变化，改变粒子颜色和运动轨迹
 * 
 * 优化点：
 * - 使用对象池模式，避免数组shift操作
 * - 强制清空未使用粒子的缓冲区数据
 * - 使用premultiplied alpha避免AdditiveBlending闪烁
 * 
 * 设计模式：工厂模式、对象池模式、观察者模式
 */

import * as THREE from 'three';

class ParticleSystem {
    /**
     * 构造函数
     * @param {SceneManager} sceneManager - 场景管理器实例
     * @param {TimeController} timeController - 时间控制器实例
     */
    constructor(sceneManager, timeController) {
        this.sceneManager = sceneManager;
        this.timeController = timeController;
        
        // 粒子系统配置
        this.config = {
            maxParticles: 3000,        // 减少最大粒子数量以提高性能
            particleSize: 0.08,         // 粒子基础大小
            spawnRate: 30,              // 每帧生成的粒子数
            baseSpeed: 0.5,             // 粒子基础速度
            baseLifetime: 3.0,          // 粒子基础生命周期（秒）
            spawnRadius: 0.5            // 粒子生成半径
        };
        
        // 对象池相关
        this.particlePool = [];              // 所有粒子对象池
        this.activeIndices = [];              // 活跃粒子索引列表
        this.freeIndices = [];                // 空闲粒子索引列表
        
        // Three.js相关
        this.particleGeometry = null;     // 粒子几何体
        this.particleMaterial = null;     // 粒子材质
        this.particleMesh = null;         // 粒子网格
        
        // 时间相关
        this.currentTimeScale = 1.0;      // 当前时间缩放
        this.currentStyle = null;         // 当前风格配置
        
        // 延迟生成粒子 - 避免初始化时的渲染问题
        this.delayFrames = 10;             // 延迟10帧后再开始生成粒子
        this.frameCount = 0;               // 当前帧计数
        this.isReadyToSpawn = false;       // 是否可以开始生成粒子
        
        // 初始化
        this.init();
    }

    /**
     * 初始化粒子系统
     * 创建几何体、材质，并设置事件监听
     */
    init() {
        // 创建粒子几何体
        this.createParticleGeometry();
        
        // 创建粒子材质
        this.createParticleMaterial();
        
        // 创建粒子网格
        this.createParticleMesh();
        
        // 初始化对象池
        this.initParticlePool();
        
        // 注册时间流速变化监听
        this.timeController.onTimeScaleChange((timeScale, style) => {
            this.onTimeScaleChange(timeScale, style);
        });
        
        // 获取初始风格
        this.currentStyle = this.timeController.getCurrentStyle();
        
        // 将更新函数注册到场景渲染循环
        this.sceneManager.addRenderCallback((delta, elapsed) => {
            this.update(delta, elapsed);
        });
    }

    /**
     * 初始化粒子对象池
     * 预分配所有粒子，避免运行时动态创建
     */
    initParticlePool() {
        this.particlePool = [];
        this.activeIndices = [];
        this.freeIndices = [];
        
        // 预分配所有粒子
        for (let i = 0; i < this.config.maxParticles; i++) {
            this.particlePool.push(this.createPooledParticle());
            this.freeIndices.push(i);
        }
        
        // 初始时绘制范围为0
        this.particleGeometry.setDrawRange(0, 0);
    }

    /**
     * 创建一个预分配的粒子对象
     * @returns {Object} 粒子对象
     */
    createPooledParticle() {
        return {
            position: new THREE.Vector3(),
            velocity: new THREE.Vector3(),
            color: { r: 0, g: 0, b: 0 },
            targetColor: { r: 0, g: 0, b: 0 },
            size: 0,
            alpha: 0,
            lifetime: 0,
            age: 0,
            isActive: false,
            trail: []
        };
    }

    /**
     * 从对象池获取一个可用粒子
     * @returns {number|null} 粒子索引或null
     */
    acquireParticle() {
        if (this.freeIndices.length === 0) {
            // 如果没有空闲粒子，尝试回收最老的活跃粒子
            if (this.activeIndices.length > 0) {
                const oldestIndex = this.activeIndices.shift();
                this.resetParticle(oldestIndex);
                this.freeIndices.push(oldestIndex);
            } else {
                return null;
            }
        }
        
        return this.freeIndices.pop();
    }

    /**
     * 释放一个粒子回对象池
     * @param {number} index - 粒子索引
     */
    releaseParticle(index) {
        const particle = this.particlePool[index];
        if (particle && particle.isActive) {
            particle.isActive = false;
            particle.alpha = 0;
            
            // 从活跃列表移除
            const activeIndex = this.activeIndices.indexOf(index);
            if (activeIndex > -1) {
                this.activeIndices.splice(activeIndex, 1);
            }
            
            // 添加到空闲列表
            this.freeIndices.push(index);
        }
    }

    /**
     * 重置粒子状态
     * @param {number} index - 粒子索引
     */
    resetParticle(index) {
        const particle = this.particlePool[index];
        if (particle) {
            particle.position.set(0, 0, 0);
            particle.velocity.set(0, 0, 0);
            particle.color.r = 0;
            particle.color.g = 0;
            particle.color.b = 0;
            particle.targetColor.r = 0;
            particle.targetColor.g = 0;
            particle.targetColor.b = 0;
            particle.size = 0;
            particle.alpha = 0;
            particle.lifetime = 0;
            particle.age = 0;
            particle.isActive = false;
            particle.trail = [];
        }
    }

    /**
     * 创建粒子几何体
     * 使用BufferGeometry高效管理大量粒子
     */
    createParticleGeometry() {
        // 创建缓冲几何体
        this.particleGeometry = new THREE.BufferGeometry();
        
        // 初始化属性数组
        const maxParticles = this.config.maxParticles;
        const positions = new Float32Array(maxParticles * 3);
        const colors = new Float32Array(maxParticles * 3);
        const sizes = new Float32Array(maxParticles);
        const alphas = new Float32Array(maxParticles);
        
        // 初始化所有粒子为透明、黑色、位于原点
        for (let i = 0; i < maxParticles; i++) {
            positions[i * 3] = 0;
            positions[i * 3 + 1] = 0;
            positions[i * 3 + 2] = 0;
            
            colors[i * 3] = 0;
            colors[i * 3 + 1] = 0;
            colors[i * 3 + 2] = 0;
            
            sizes[i] = 0;
            alphas[i] = 0;
        }
        
        // 设置属性
        this.particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        this.particleGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        this.particleGeometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
        this.particleGeometry.setAttribute('alpha', new THREE.BufferAttribute(alphas, 1));
        
        // 标记所有属性需要初始更新
        this.particleGeometry.attributes.position.needsUpdate = true;
        this.particleGeometry.attributes.color.needsUpdate = true;
        this.particleGeometry.attributes.size.needsUpdate = true;
        this.particleGeometry.attributes.alpha.needsUpdate = true;
    }

    /**
     * 创建粒子材质
     * 使用自定义着色器实现高级视觉效果
     * 优化：使用premultiplied alpha避免AdditiveBlending闪烁
     */
    createParticleMaterial() {
        // 顶点着色器
        const vertexShader = `
            attribute float size;
            attribute float alpha;
            attribute vec3 color;
            
            varying float vAlpha;
            varying vec3 vColor;
            
            void main() {
                vAlpha = alpha;
                vColor = color;
                
                vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                gl_PointSize = size * (300.0 / -mvPosition.z);
                gl_Position = projectionMatrix * mvPosition;
            }
        `;
        
        // 片元着色器 - 使用premultiplied alpha
        const fragmentShader = `
            varying float vAlpha;
            varying vec3 vColor;
            
            void main() {
                // 创建圆形粒子
                float dist = length(gl_PointCoord - vec2(0.5));
                if (dist > 0.5) discard;
                
                // 平滑边缘
                float edgeAlpha = 1.0 - smoothstep(0.3, 0.5, dist);
                
                // 预乘alpha - 关键优化，避免AdditiveBlending闪烁
                float finalAlpha = edgeAlpha * vAlpha;
                vec3 finalColor = vColor * finalAlpha;
                
                // 使用预乘alpha格式输出
                gl_FragColor = vec4(finalColor, finalAlpha);
            }
        `;
        
        // 创建着色器材质
        // 使用CustomBlending配合premultiplied alpha
        this.particleMaterial = new THREE.ShaderMaterial({
            vertexShader: vertexShader,
            fragmentShader: fragmentShader,
            uniforms: {},
            transparent: true,
            depthWrite: false,
            // 使用自定义混合模式配合premultiplied alpha
            blending: THREE.CustomBlending,
            blendEquation: THREE.AddEquation,
            blendSrc: THREE.OneFactor,
            blendDst: THREE.OneMinusSrcAlphaFactor,
            vertexColors: true,
            // 确保正确的渲染顺序
            sortParticles: false
        });
    }

    /**
     * 创建粒子网格
     * 使用Points渲染大量粒子
     */
    createParticleMesh() {
        this.particleMesh = new THREE.Points(
            this.particleGeometry,
            this.particleMaterial
        );
        
        // 设置渲染顺序 - 在不透明物体之后渲染
        this.particleMesh.renderOrder = 1000;
        
        // 添加到场景
        this.sceneManager.addToScene(this.particleMesh);
    }

    /**
     * 时间流速变化处理
     * @param {number} timeScale - 新的时间缩放值
     * @param {Object} style - 新的风格配置
     */
    onTimeScaleChange(timeScale, style) {
        this.currentTimeScale = timeScale;
        this.currentStyle = style;
    }

    /**
     * 每帧更新函数
     * 生成新粒子，更新现有粒子状态
     * 优化：添加延迟生成逻辑，避免初始化时的渲染问题
     * @param {number} delta - 时间增量（秒）
     * @param {number} elapsed - 经过的总时间（秒）
     */
    update(delta, elapsed) {
        // 帧计数增加
        this.frameCount++;
        
        // 检查是否达到延迟帧数
        if (!this.isReadyToSpawn) {
            if (this.frameCount >= this.delayFrames) {
                this.isReadyToSpawn = true;
                console.log('🟢 粒子系统准备就绪，开始生成粒子');
            }
        }
        
        // 只有在准备就绪后才生成新粒子
        if (this.isReadyToSpawn) {
            this.spawnParticles(delta);
        }
        
        // 更新现有粒子（即使在延迟期间也要更新，确保已激活的粒子正常运行）
        this.updateActiveParticles(delta, elapsed);
        
        // 更新几何体数据
        this.updateGeometry();
    }

    /**
     * 生成新粒子
     * @param {number} delta - 时间增量
     */
    spawnParticles(delta) {
        // 根据时间流速调整生成速率
        const adjustedSpawnRate = this.config.spawnRate * this.currentTimeScale;
        const particlesToSpawn = Math.floor(adjustedSpawnRate * delta);
        
        for (let i = 0; i < particlesToSpawn; i++) {
            // 从对象池获取粒子
            const index = this.acquireParticle();
            if (index !== null) {
                this.activateParticle(index);
                this.activeIndices.push(index);
            }
        }
    }

    /**
     * 激活一个粒子（初始化其状态）
     * @param {number} index - 粒子索引
     */
    activateParticle(index) {
        const particle = this.particlePool[index];
        
        // 在球体表面随机生成位置
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        
        const x = this.config.spawnRadius * Math.sin(phi) * Math.cos(theta);
        const y = this.config.spawnRadius * Math.sin(phi) * Math.sin(theta);
        const z = this.config.spawnRadius * Math.cos(phi);
        
        // 计算初始速度方向（向外）
        const speed = this.config.baseSpeed * (0.5 + Math.random() * 0.5);
        
        // 添加一些随机扰动
        const noiseX = (Math.random() - 0.5) * 0.3;
        const noiseY = (Math.random() - 0.5) * 0.3;
        const noiseZ = (Math.random() - 0.5) * 0.3;
        
        // 生命周期
        const lifetime = this.config.baseLifetime * (0.5 + Math.random() * 1.0);
        
        // 获取当前颜色
        const color = this.currentStyle ? this.currentStyle.color : { r: 1.0, g: 0.8, b: 0.3 };
        
        // 设置粒子状态
        particle.position.set(x, y, z);
        particle.velocity.set(
            x * speed + noiseX,
            y * speed + noiseY,
            z * speed + noiseZ
        );
        
        particle.color.r = color.r;
        particle.color.g = color.g;
        particle.color.b = color.b;
        
        particle.targetColor.r = color.r;
        particle.targetColor.g = color.g;
        particle.targetColor.b = color.b;
        
        particle.size = this.config.particleSize * (0.5 + Math.random() * 1.0);
        particle.alpha = 0.0;
        particle.lifetime = lifetime;
        particle.age = 0.0;
        particle.isActive = true;
        particle.trail = [];
    }

    /**
     * 更新所有活跃粒子状态
     * @param {number} delta - 时间增量
     * @param {number} elapsed - 总时间
     */
    updateActiveParticles(delta, elapsed) {
        // 获取当前风格配置
        const style = this.currentStyle || this.timeController.getInterpolatedStyle();
        
        // 遍历活跃粒子（倒序遍历以便安全移除）
        for (let i = this.activeIndices.length - 1; i >= 0; i--) {
            const index = this.activeIndices[i];
            const particle = this.particlePool[index];
            
            if (!particle || !particle.isActive) continue;
            
            // 更新年龄
            particle.age += delta;
            
            // 检查是否过期
            if (particle.age >= particle.lifetime) {
                this.releaseParticle(index);
                continue;
            }
            
            // 计算生命周期比例（0-1）
            const lifeRatio = particle.age / particle.lifetime;
            
            // 根据时间流速调整速度
            const speedMultiplier = style.particleSpeed || 1.0;
            
            // 更新位置
            particle.position.add(
                particle.velocity.clone().multiplyScalar(delta * speedMultiplier)
            );
            
            // 更新透明度（淡入淡出）
            if (lifeRatio < 0.1) {
                // 前10%生命周期：淡入
                particle.alpha = lifeRatio / 0.1;
            } else if (lifeRatio > 0.7) {
                // 后30%生命周期：淡出
                particle.alpha = (1.0 - lifeRatio) / 0.3;
            } else {
                // 中间阶段：保持完全可见
                particle.alpha = 1.0;
            }
            
            // 应用发光强度
            const glowIntensity = style.glowIntensity || 0.7;
            particle.alpha *= glowIntensity;
            
            // 确保alpha不为负
            particle.alpha = Math.max(0, particle.alpha);
            
            // 更新目标颜色
            particle.targetColor = style.color;
            
            // 平滑过渡颜色
            particle.color.r += (particle.targetColor.r - particle.color.r) * 0.1;
            particle.color.g += (particle.targetColor.g - particle.color.g) * 0.1;
            particle.color.b += (particle.targetColor.b - particle.color.b) * 0.1;
            
            // 添加一些动态效果
            const pulse = Math.sin(elapsed * 2 + particle.position.x) * 0.5 + 0.5;
            particle.size = this.config.particleSize * (0.8 + pulse * 0.4);
        }
    }

    /**
     * 更新几何体数据
     * 关键优化：确保所有未使用的粒子都被正确隐藏
     */
    updateGeometry() {
        const positions = this.particleGeometry.attributes.position.array;
        const colors = this.particleGeometry.attributes.color.array;
        const sizes = this.particleGeometry.attributes.size.array;
        const alphas = this.particleGeometry.attributes.alpha.array;
        
        // 首先，强制清空所有粒子的alpha为0
        // 这是防止闪烁的关键 - 确保未使用的粒子完全透明
        for (let i = 0; i < this.config.maxParticles; i++) {
            alphas[i] = 0.0;
            sizes[i] = 0.0;
            colors[i * 3] = 0.0;
            colors[i * 3 + 1] = 0.0;
            colors[i * 3 + 2] = 0.0;
            positions[i * 3] = 0.0;
            positions[i * 3 + 1] = 0.0;
            positions[i * 3 + 2] = -1000.0;  // 移到视口外
        }
        
        // 然后，只更新活跃粒子
        for (let i = 0; i < this.activeIndices.length; i++) {
            const particleIndex = this.activeIndices[i];
            const particle = this.particlePool[particleIndex];
            
            if (!particle || !particle.isActive) continue;
            
            // 位置
            positions[particleIndex * 3] = particle.position.x;
            positions[particleIndex * 3 + 1] = particle.position.y;
            positions[particleIndex * 3 + 2] = particle.position.z;
            
            // 颜色
            colors[particleIndex * 3] = particle.color.r;
            colors[particleIndex * 3 + 1] = particle.color.g;
            colors[particleIndex * 3 + 2] = particle.color.b;
            
            // 大小
            sizes[particleIndex] = particle.size;
            
            // 透明度
            alphas[particleIndex] = particle.alpha;
        }
        
        // 标记属性需要更新
        this.particleGeometry.attributes.position.needsUpdate = true;
        this.particleGeometry.attributes.color.needsUpdate = true;
        this.particleGeometry.attributes.size.needsUpdate = true;
        this.particleGeometry.attributes.alpha.needsUpdate = true;
        
        // 更新绘制范围 - 只绘制到最大活跃索引+1
        if (this.activeIndices.length > 0) {
            // 找到最大的活跃索引
            let maxActiveIndex = 0;
            for (let i = 0; i < this.activeIndices.length; i++) {
                if (this.activeIndices[i] > maxActiveIndex) {
                    maxActiveIndex = this.activeIndices[i];
                }
            }
            this.particleGeometry.setDrawRange(0, maxActiveIndex + 1);
        } else {
            this.particleGeometry.setDrawRange(0, 0);
        }
    }

    /**
     * 获取粒子数量
     * @returns {number} 当前活跃粒子数量
     */
    getParticleCount() {
        return this.activeIndices.length;
    }

    /**
     * 重置粒子系统
     * 清除所有粒子
     */
    reset() {
        // 释放所有活跃粒子
        for (let i = this.activeIndices.length - 1; i >= 0; i--) {
            this.releaseParticle(this.activeIndices[i]);
        }
        
        // 重置几何体
        const alphas = this.particleGeometry.attributes.alpha.array;
        const sizes = this.particleGeometry.attributes.size.array;
        
        for (let i = 0; i < this.config.maxParticles; i++) {
            alphas[i] = 0.0;
            sizes[i] = 0.0;
        }
        
        this.particleGeometry.attributes.alpha.needsUpdate = true;
        this.particleGeometry.attributes.size.needsUpdate = true;
        this.particleGeometry.setDrawRange(0, 0);
    }

    /**
     * 清理资源
     * 释放几何体和材质
     */
    dispose() {
        this.reset();
        
        if (this.particleMesh) {
            this.sceneManager.removeFromScene(this.particleMesh);
        }
        
        if (this.particleGeometry) {
            this.particleGeometry.dispose();
        }
        
        if (this.particleMaterial) {
            this.particleMaterial.dispose();
        }
    }
}

export default ParticleSystem;
