/**
 * 3D时钟模型模块 (Clock3D)
 * 
 * 职责：
 * - 创建精美的3D时钟模型（表盘、刻度、指针）
 * - 实时更新指针转动角度
 * - 响应时间流速变化，调整转动速度和视觉效果
 * - 提供时钟与粒子系统的视觉联动
 * 
 * 设计模式：组合模式（时钟由多个组件组合而成）
 */

import * as THREE from 'three';
import gsap from 'gsap';

class Clock3D {
    /**
     * 构造函数
     * @param {SceneManager} sceneManager - 场景管理器实例
     * @param {TimeController} timeController - 时间控制器实例
     */
    constructor(sceneManager, timeController) {
        this.sceneManager = sceneManager;
        this.timeController = timeController;
        
        // 时钟组（包含所有时钟组件）
        this.clockGroup = null;
        
        // 时钟组件
        this.clockFace = null;       // 表盘
        this.hourHand = null;        // 时针
        this.minuteHand = null;      // 分针
        this.secondHand = null;      // 秒针
        this.centerDot = null;       // 中心点
        this.markerGroup = null;     // 刻度标记组
        
        // 发光效果
        this.hourGlow = null;        // 时针发光
        this.minuteGlow = null;      // 分针发光
        this.secondGlow = null;      // 秒针发光
        
        // 时间相关
        this.elapsedTime = 0;        // 经过的时间（秒）
        this.currentTimeScale = 1.0;  // 当前时间缩放
        this.currentStyle = null;     // 当前风格配置
        
        // 配置参数
        this.config = {
            clockRadius: 3.0,         // 表盘半径
            clockThickness: 0.1,       // 表盘厚度
            hourHandLength: 1.5,       // 时针长度
            hourHandWidth: 0.12,       // 时针宽度
            minuteHandLength: 2.2,     // 分针长度
            minuteHandWidth: 0.08,     // 分针宽度
            secondHandLength: 2.5,     // 秒针长度
            secondHandWidth: 0.04      // 秒针宽度
        };
        
        // 初始化
        this.init();
    }

    /**
     * 初始化3D时钟
     */
    init() {
        // 创建时钟组
        this.clockGroup = new THREE.Group();
        
        // 创建各个组件
        this.createClockFace();
        this.createMarkers();
        this.createHands();
        this.createCenterDot();
        this.createGlowEffects();
        
        // 设置时钟位置
        this.clockGroup.position.set(0, 0, 0);
        
        // 添加到场景
        this.sceneManager.addToScene(this.clockGroup);
        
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
     * 创建表盘
     * 优化：使用封闭几何体避免 Z-fighting 和闪烁问题
     */
    createClockFace() {
        // 表盘几何体 - 使用封闭的圆柱体 (openEnded: false)
        const geometry = new THREE.CylinderGeometry(
            this.config.clockRadius,
            this.config.clockRadius,
            this.config.clockThickness,
            64,
            1,
            false
        );
        
        // 旋转几何体使其面向相机
        geometry.rotateX(Math.PI / 2);
        
        // 计算法线确保光照正确
        geometry.computeVertexNormals();
        
        // 表盘材质 - 使用 FrontSide 而非 DoubleSide 避免渲染冲突
        const material = new THREE.MeshStandardMaterial({
            color: 0x1a1a2e,
            metalness: 0.3,
            roughness: 0.4,
            side: THREE.FrontSide,
            transparent: false
        });
        
        // 创建网格
        this.clockFace = new THREE.Mesh(geometry, material);
        this.clockFace.renderOrder = 1;
        
        // 添加到时钟组
        this.clockGroup.add(this.clockFace);
        
        // 创建表盘边框
        const borderGeometry = new THREE.TorusGeometry(
            this.config.clockRadius + 0.02,
            0.05,
            16,
            64
        );
        borderGeometry.rotateX(Math.PI / 2);
        borderGeometry.computeVertexNormals();
        
        const borderMaterial = new THREE.MeshStandardMaterial({
            color: 0x3a3a5e,
            metalness: 0.5,
            roughness: 0.4,
            transparent: false
        });
        
        const border = new THREE.Mesh(borderGeometry, borderMaterial);
        // 增加边框与表盘之间的距离，避免 Z-fighting
        border.position.y = this.config.clockThickness / 2 + 0.1;
        border.renderOrder = 2;
        
        this.clockGroup.add(border);
    }

    /**
     * 创建刻度标记
     * 优化：增加各层之间的距离，避免 Z-fighting 和闪烁
     */
    createMarkers() {
        this.markerGroup = new THREE.Group();
        
        // 基础高度偏移 - 从表盘顶面开始
        const baseY = this.config.clockThickness / 2;
        
        // 各层高度差 - 确保足够大以避免 Z-fighting
        const layerSmall = 0.15;    // 小刻度层
        const layerLarge = 0.20;    // 大刻度层
        const layerNumber = 0.25;   // 数字标记层
        
        // 12个主要刻度（小时）
        for (let i = 0; i < 12; i++) {
            const angle = (i / 12) * Math.PI * 2 - Math.PI / 2;
            
            // 刻度位置
            const x = Math.cos(angle) * (this.config.clockRadius - 0.3);
            const z = Math.sin(angle) * (this.config.clockRadius - 0.3);
            
            // 刻度几何体（大刻度）
            const geometry = new THREE.BoxGeometry(0.06, 0.08, 0.2);
            geometry.computeVertexNormals();
            
            // 使用MeshStandardMaterial
            const material = new THREE.MeshStandardMaterial({
                color: 0xffffff,
                metalness: 0.3,
                roughness: 0.5,
                transparent: false
            });
            
            const marker = new THREE.Mesh(geometry, material);
            marker.position.set(x, baseY + layerLarge, z);
            marker.rotation.y = -angle;
            marker.renderOrder = 5;
            
            this.markerGroup.add(marker);
            
            // 数字标记（每3小时一个）
            if (i % 3 === 0) {
                const numberGeometry = new THREE.BoxGeometry(0.15, 0.02, 0.15);
                numberGeometry.computeVertexNormals();
                
                const numberMaterial = new THREE.MeshStandardMaterial({
                    color: 0x64ffda,
                    metalness: 0.2,
                    roughness: 0.5,
                    transparent: false
                });
                
                const numberMarker = new THREE.Mesh(numberGeometry, numberMaterial);
                const numX = Math.cos(angle) * (this.config.clockRadius - 0.6);
                const numZ = Math.sin(angle) * (this.config.clockRadius - 0.6);
                numberMarker.position.set(numX, baseY + layerNumber, numZ);
                numberMarker.renderOrder = 6;
                
                this.markerGroup.add(numberMarker);
            }
        }
        
        // 60个小刻度（分钟）
        for (let i = 0; i < 60; i++) {
            // 跳过与小时刻度重合的位置
            if (i % 5 === 0) continue;
            
            const angle = (i / 60) * Math.PI * 2 - Math.PI / 2;
            
            const x = Math.cos(angle) * (this.config.clockRadius - 0.25);
            const z = Math.sin(angle) * (this.config.clockRadius - 0.25);
            
            // 小刻度几何体
            const geometry = new THREE.BoxGeometry(0.02, 0.04, 0.1);
            geometry.computeVertexNormals();
            
            // 使用MeshStandardMaterial
            const material = new THREE.MeshStandardMaterial({
                color: 0x888888,
                metalness: 0.2,
                roughness: 0.6,
                transparent: false
            });
            
            const marker = new THREE.Mesh(geometry, material);
            marker.position.set(x, baseY + layerSmall, z);
            marker.rotation.y = -angle;
            marker.renderOrder = 4;
            
            this.markerGroup.add(marker);
        }
        
        this.clockGroup.add(this.markerGroup);
    }

    /**
     * 创建指针
     * 优化：增加各层之间的距离，避免 Z-fighting
     */
    createHands() {
        // 基础高度偏移 - 从表盘顶面开始
        const baseY = this.config.clockThickness / 2;
        
        // 指针层高度 - 确保在数字标记层之上
        const layerHour = 0.35;    // 时针层
        const layerMinute = 0.40;  // 分针层
        const layerSecond = 0.45;  // 秒针层
        
        // 创建时针（最底层）
        this.hourHand = this.createHand(
            this.config.hourHandLength,
            this.config.hourHandWidth,
            0xffcc66,
            'hour',
            layerHour
        );
        
        // 创建分针（中间层）
        this.minuteHand = this.createHand(
            this.config.minuteHandLength,
            this.config.minuteHandWidth,
            0x66ccff,
            'minute',
            layerMinute
        );
        
        // 创建秒针（最上层）
        this.secondHand = this.createHand(
            this.config.secondHandLength,
            this.config.secondHandWidth,
            0xff6666,
            'second',
            layerSecond
        );
    }

    /**
     * 创建单个指针
     * 优化：为不同指针设置不同的z位置，避免Z-fighting
     * 使用更简单的材质，避免闪烁
     * @param {number} length - 指针长度
     * @param {number} width - 指针宽度
     * @param {number} color - 指针颜色
     * @param {string} type - 指针类型（hour/minute/second）
     * @param {number} heightOffset - 高度偏移，用于避免Z-fighting
     * @returns {THREE.Mesh} 指针对象
     */
    createHand(length, width, color, type, heightOffset) {
        // 创建指针形状
        const shape = new THREE.Shape();
        
        // 指针尖端
        const tipWidth = width * 0.3;
        const baseWidth = width;
        const baseHeight = length * 0.2;
        
        shape.moveTo(-tipWidth, 0);
        shape.lineTo(tipWidth, 0);
        shape.lineTo(baseWidth, length - baseHeight);
        shape.lineTo(baseWidth * 0.8, length);
        shape.lineTo(-baseWidth * 0.8, length);
        shape.lineTo(-baseWidth, length - baseHeight);
        shape.closePath();
        
        // 挤压几何体 - 简化，禁用倒角避免复杂的几何体
        const extrudeSettings = {
            depth: 0.06,
            bevelEnabled: false  // 禁用倒角，简化几何体
        };
        
        const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
        
        // 调整几何体中心
        geometry.center();
        geometry.translate(0, length / 2, 0);
        
        // 计算法线，确保光照正确
        geometry.computeVertexNormals();
        
        // 创建材质 - 使用MeshStandardMaterial，避免MeshPhysicalMaterial的复杂性
        // 禁用emissive以避免闪烁，确保不透明
        const material = new THREE.MeshStandardMaterial({
            color: color,
            metalness: 0.3,  // 降低金属感
            roughness: 0.6,  // 增加粗糙度
            transparent: false,  // 确保不透明
            opacity: 1.0,
            emissive: 0x000000,  // 禁用自发光
            emissiveIntensity: 0.0,
            side: THREE.FrontSide  // 只渲染正面
        });
        
        // 创建网格
        const hand = new THREE.Mesh(geometry, material);
        
        // 调整位置和旋转 - 使用不同的高度避免Z-fighting
        hand.position.y = this.config.clockThickness / 2 + heightOffset;
        hand.rotation.x = Math.PI / 2;
        
        // 设置渲染顺序 - 确保正确的叠加顺序
        // 时针：renderOrder = 10 (最低)
        // 分针：renderOrder = 11 (中间)
        // 秒针：renderOrder = 12 (最高)
        const renderOrderMap = {
            'hour': 10,
            'minute': 11,
            'second': 12
        };
        hand.renderOrder = renderOrderMap[type] || 10;
        
        // 添加到时钟组
        this.clockGroup.add(hand);
        
        return hand;
    }

    /**
     * 创建中心点
     * 优化：增加各层之间的距离，避免 Z-fighting
     */
    createCenterDot() {
        // 基础高度偏移 - 从表盘顶面开始
        const baseY = this.config.clockThickness / 2;
        
        // 中心点层高度 - 确保在秒针层之上
        const layerOuter = 0.50;   // 外圆环层
        const layerInner = 0.55;   // 内点层
        
        // 外圆环
        const outerGeometry = new THREE.CylinderGeometry(0.15, 0.15, 0.08, 32);
        outerGeometry.rotateX(Math.PI / 2);
        outerGeometry.computeVertexNormals();
        
        const outerMaterial = new THREE.MeshStandardMaterial({
            color: 0x2a2a4e,
            metalness: 0.5,
            roughness: 0.4,
            transparent: false
        });
        
        const outerDot = new THREE.Mesh(outerGeometry, outerMaterial);
        outerDot.position.y = baseY + layerOuter;
        outerDot.renderOrder = 15;
        
        // 内点
        const innerGeometry = new THREE.CylinderGeometry(0.08, 0.08, 0.1, 32);
        innerGeometry.rotateX(Math.PI / 2);
        innerGeometry.computeVertexNormals();
        
        const innerMaterial = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            metalness: 0.7,
            roughness: 0.3,
            transparent: false
        });
        
        this.centerDot = new THREE.Mesh(innerGeometry, innerMaterial);
        this.centerDot.position.y = baseY + layerInner;
        this.centerDot.renderOrder = 16;
        
        this.clockGroup.add(outerDot);
        this.clockGroup.add(this.centerDot);
    }

    /**
     * 创建发光效果 - 优化版
     * 使用正确的混合模式避免闪烁
     */
    createGlowEffects() {
        // 创建发光材质 - 使用premultiplied alpha避免闪烁
        const createGlowMaterial = (color) => {
            return new THREE.MeshBasicMaterial({
                color: color,
                transparent: true,
                opacity: 0.0,  // 初始完全透明
                side: THREE.BackSide,
                depthWrite: false,  // 禁用深度写入避免闪烁
                blending: THREE.CustomBlending,  // 使用自定义混合
                blendEquation: THREE.AddEquation,
                blendSrc: THREE.OneFactor,
                blendDst: THREE.OneMinusSrcAlphaFactor
            });
        };
        
        // 时针发光
        const hourGlowGeometry = new THREE.ConeGeometry(0.3, this.config.hourHandLength + 0.5, 32);
        hourGlowGeometry.rotateX(Math.PI / 2);
        this.hourGlow = new THREE.Mesh(hourGlowGeometry, createGlowMaterial(0xffcc66));
        this.hourGlow.position.y = this.config.clockThickness / 2 + 0.04;
        this.hourGlow.visible = false;
        this.hourGlow.renderOrder = 500;  // 设置渲染顺序
        this.clockGroup.add(this.hourGlow);
        
        // 分针发光
        const minuteGlowGeometry = new THREE.ConeGeometry(0.25, this.config.minuteHandLength + 0.5, 32);
        minuteGlowGeometry.rotateX(Math.PI / 2);
        this.minuteGlow = new THREE.Mesh(minuteGlowGeometry, createGlowMaterial(0x66ccff));
        this.minuteGlow.position.y = this.config.clockThickness / 2 + 0.04;
        this.minuteGlow.visible = false;
        this.minuteGlow.renderOrder = 501;  // 设置渲染顺序
        this.clockGroup.add(this.minuteGlow);
        
        // 秒针发光
        const secondGlowGeometry = new THREE.ConeGeometry(0.2, this.config.secondHandLength + 0.5, 32);
        secondGlowGeometry.rotateX(Math.PI / 2);
        this.secondGlow = new THREE.Mesh(secondGlowGeometry, createGlowMaterial(0xff6666));
        this.secondGlow.position.y = this.config.clockThickness / 2 + 0.04;
        this.secondGlow.visible = false;
        this.secondGlow.renderOrder = 502;  // 设置渲染顺序
        this.clockGroup.add(this.secondGlow);
    }

    /**
     * 时间流速变化处理
     * @param {number} timeScale - 新的时间缩放值
     * @param {Object} style - 新的风格配置
     */
    onTimeScaleChange(timeScale, style) {
        this.currentTimeScale = timeScale;
        this.currentStyle = style;
        
        // 禁用发光效果，因为它们显示异常
        // 可以在未来版本中修复后再启用
        // const glowOpacity = Math.min(0.6, timeScale * 0.1);
        // const glowVisible = timeScale > 1.5;
        
        // 始终隐藏发光效果
        if (this.hourGlow) {
            this.hourGlow.visible = false;
        }
        if (this.minuteGlow) {
            this.minuteGlow.visible = false;
        }
        if (this.secondGlow) {
            this.secondGlow.visible = false;
        }
        
        // 更新指针颜色以匹配当前风格
        if (this.currentStyle && this.currentStyle.color) {
            const color = new THREE.Color(
                this.currentStyle.color.r,
                this.currentStyle.color.g,
                this.currentStyle.color.b
            );
            
            // 平滑过渡颜色
            gsap.to(this.centerDot.material.color, {
                r: color.r,
                g: color.g,
                b: color.b,
                duration: 0.5
            });
        }
    }

    /**
     * 每帧更新函数
     * 更新指针角度
     * @param {number} delta - 时间增量（秒）
     * @param {number} elapsed - 经过的总时间（秒）
     */
    update(delta, elapsed) {
        // 累积时间
        this.elapsedTime += delta;
        
        // 计算当前时间
        const totalSeconds = this.elapsedTime;
        const hours = (totalSeconds / 3600) % 12;
        const minutes = (totalSeconds / 60) % 60;
        const seconds = totalSeconds % 60;
        
        // 计算指针角度
        // 12小时制，从顶部开始（-Math.PI/2）
        const hourAngle = (hours / 12) * Math.PI * 2 - Math.PI / 2;
        const minuteAngle = (minutes / 60) * Math.PI * 2 - Math.PI / 2;
        const secondAngle = (seconds / 60) * Math.PI * 2 - Math.PI / 2;
        
        // 更新指针旋转
        if (this.hourHand) {
            this.hourHand.rotation.z = -hourAngle;
        }
        if (this.minuteHand) {
            this.minuteHand.rotation.z = -minuteAngle;
        }
        if (this.secondHand) {
            this.secondHand.rotation.z = -secondAngle;
        }
        
        // 更新发光效果的旋转
        if (this.hourGlow && this.hourGlow.visible) {
            this.hourGlow.rotation.z = -hourAngle;
        }
        if (this.minuteGlow && this.minuteGlow.visible) {
            this.minuteGlow.rotation.z = -minuteAngle;
        }
        if (this.secondGlow && this.secondGlow.visible) {
            this.secondGlow.rotation.z = -secondAngle;
        }
        
        // 移除自动旋转 - 这是导致近距离观察时闪烁的主要原因之一
        // 原代码：
        // this.clockGroup.rotation.y = Math.sin(elapsed * 0.1) * 0.1;
        // this.clockGroup.rotation.x = Math.cos(elapsed * 0.07) * 0.05;
        // 
        // 问题分析：
        // 1. 自动旋转导致时钟各层在深度缓冲中的相对位置不断变化
        // 2. 当各层距离非常近时，这种微小变化会导致 Z-fighting 闪烁
        // 3. 用户移动视角后问题消失，因为 OrbitControls 接管了旋转控制
        //
        // 解决方案：
        // 1. 移除自动旋转，让用户通过 OrbitControls 控制视角
        // 2. 如果需要动态感，可以考虑其他不影响深度缓冲的方式
        //    如：粒子动画、指针颜色变化、光照变化等
    }

    /**
     * 获取时钟组
     * @returns {THREE.Group} 时钟组对象
     */
    getClockGroup() {
        return this.clockGroup;
    }

    /**
     * 重置时钟
     */
    reset() {
        this.elapsedTime = 0;
    }

    /**
     * 清理资源
     */
    dispose() {
        if (this.clockGroup) {
            this.sceneManager.removeFromScene(this.clockGroup);
            
            // 清理所有子对象
            this.clockGroup.traverse((child) => {
                if (child instanceof THREE.Mesh) {
                    if (child.geometry) child.geometry.dispose();
                    if (child.material) {
                        if (Array.isArray(child.material)) {
                            child.material.forEach(m => m.dispose());
                        } else {
                            child.material.dispose();
                        }
                    }
                }
            });
        }
    }
}

export default Clock3D;
