/**
 * 场景管理器模块 (SceneManager)
 * 
 * 职责：
 * - 初始化和管理Three.js核心组件（场景、相机、渲染器）
 * - 处理窗口大小变化
 * - 管理场景中的光照和环境
 * - 提供渲染循环接口
 * 
 * 设计模式：单例模式
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

class SceneManager {
    /**
     * 构造函数
     * @param {HTMLElement} container - 渲染容器DOM元素
     */
    constructor(container) {
        this.container = container;
        
        // 核心Three.js组件
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.controls = null;
        
        // 渲染循环相关
        this.animationId = null;
        this.onRenderCallbacks = [];
        
        // 时间相关
        this.clock = new THREE.Clock();
        this.timeScale = 1.0;
        
        // 初始化场景
        this.init();
    }

    /**
     * 初始化场景组件
     * 创建场景、相机、渲染器、光照和控制器
     */
    init() {
        // 创建场景
        this.createScene();
        
        // 创建相机
        this.createCamera();
        
        // 创建渲染器
        this.createRenderer();
        
        // 创建光照
        this.createLights();
        
        // 创建轨道控制器
        this.createControls();
        
        // 添加事件监听
        this.addEventListeners();
        
        // 启动渲染循环
        this.startRenderLoop();
    }

    /**
     * 创建Three.js场景
     * 设置背景色和雾化效果
     */
    createScene() {
        this.scene = new THREE.Scene();
        
        // 深色背景
        this.scene.background = new THREE.Color(0x050510);
        
        // 添加雾化效果，增强深度感
        this.scene.fog = new THREE.FogExp2(0x050510, 0.02);
    }

    /**
     * 创建透视相机
     * 设置视角、宽高比、近裁面和远裁面
     */
    createCamera() {
        const aspect = this.container.clientWidth / this.container.clientHeight;
        
        this.camera = new THREE.PerspectiveCamera(
            60,           // 视角
            aspect,       // 宽高比
            0.1,          // 近裁面
            1000          // 远裁面
        );
        
        // 相机初始位置
        this.camera.position.set(0, 5, 15);
        
        // 相机指向场景中心
        this.camera.lookAt(0, 0, 0);
    }

    /**
     * 创建WebGL渲染器
     * 启用抗锯齿，禁用阴影以避免初始化闪烁
     */
    createRenderer() {
        this.renderer = new THREE.WebGLRenderer({
            antialias: true,        // 抗锯齿
            alpha: true,             // 透明背景
            powerPreference: 'high-performance'  // 性能优先
        });
        
        // 设置渲染器大小
        this.renderer.setSize(
            this.container.clientWidth,
            this.container.clientHeight
        );
        
        // 设置设备像素比，防止模糊
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        
        // 禁用阴影以避免初始化时的闪烁问题
        // 阴影映射需要几帧才能正确渲染，可能导致初始化闪烁
        this.renderer.shadowMap.enabled = false;
        
        // 将渲染器添加到容器
        this.container.appendChild(this.renderer.domElement);
    }

    /**
     * 创建场景光照
     * 组合环境光、方向光和点光源，营造柔和的光影效果
     */
    createLights() {
        // 环境光：提供基础照明
        const ambientLight = new THREE.AmbientLight(0x404040, 0.5);
        this.scene.add(ambientLight);
        
        // 主方向光：模拟主光源
        const mainLight = new THREE.DirectionalLight(0xffffff, 1.0);
        mainLight.position.set(5, 10, 5);
        mainLight.castShadow = true;
        
        // 优化阴影质量
        mainLight.shadow.mapSize.width = 2048;
        mainLight.shadow.mapSize.height = 2048;
        mainLight.shadow.camera.near = 0.5;
        mainLight.shadow.camera.far = 50;
        mainLight.shadow.camera.left = -20;
        mainLight.shadow.camera.right = 20;
        mainLight.shadow.camera.top = 20;
        mainLight.shadow.camera.bottom = -20;
        
        this.scene.add(mainLight);
        
        // 暖色补光：增强温馨感
        const warmFill = new THREE.PointLight(0xffaa55, 0.5, 30);
        warmFill.position.set(-10, 5, -10);
        this.scene.add(warmFill);
        
        // 冷色补光：增强科技感
        const coolFill = new THREE.PointLight(0x55aaff, 0.3, 30);
        coolFill.position.set(10, 5, 10);
        this.scene.add(coolFill);
    }

    /**
     * 创建轨道控制器
     * 允许用户通过鼠标交互控制相机视角
     */
    createControls() {
        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        
        // 控制器配置 - 优化：禁用阻尼避免初始化闪烁
        this.controls.enableDamping = false;           // 禁用阻尼效果，避免初始化时的位置不稳定
        this.controls.enableZoom = true;               // 允许缩放
        this.controls.enablePan = false;               // 禁止平移
        this.controls.minDistance = 5;                 // 最小距离
        this.controls.maxDistance = 50;                // 最大距离
        this.controls.maxPolarAngle = Math.PI * 0.9;  // 最大仰角（防止翻转）
        this.controls.minPolarAngle = Math.PI * 0.1;  // 最小仰角
        
        // 自动旋转（默认关闭）
        this.controls.autoRotate = false;
        this.controls.autoRotateSpeed = 0.5;
        
        // 强制更新控制器，确保与相机位置同步
        this.controls.update();
    }

    /**
     * 添加事件监听器
     * 处理窗口大小变化等事件
     */
    addEventListeners() {
        // 窗口大小变化事件
        window.addEventListener('resize', () => this.onWindowResize());
    }

    /**
     * 窗口大小变化处理
     * 更新相机宽高比和渲染器尺寸
     */
    onWindowResize() {
        const width = this.container.clientWidth;
        const height = this.container.clientHeight;
        
        // 更新相机
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        
        // 更新渲染器
        this.renderer.setSize(width, height);
    }

    /**
     * 启动渲染循环
     * 使用requestAnimationFrame实现流畅动画
     * 优化：确保第一帧渲染前控制器已完全同步
     */
    startRenderLoop() {
        // 先执行一次控制器更新和渲染，确保初始状态正确
        this.controls.update();
        this.renderer.render(this.scene, this.camera);
        
        let frameCount = 0;
        
        const animate = () => {
            this.animationId = requestAnimationFrame(animate);
            
            // 获取时间增量（受时间缩放影响）
            const delta = this.clock.getDelta() * this.timeScale;
            const elapsed = this.clock.getElapsedTime();
            
            // 更新控制器
            this.controls.update();
            
            // 执行所有渲染回调
            this.onRenderCallbacks.forEach(callback => {
                callback(delta, elapsed);
            });
            
            // 执行渲染
            this.renderer.render(this.scene, this.camera);
            
            frameCount++;
        };
        
        animate();
    }

    /**
     * 停止渲染循环
     */
    stopRenderLoop() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
    }

    /**
     * 添加渲染回调
     * 其他模块可通过此方法注册每帧更新逻辑
     * @param {Function} callback - 回调函数，接收(delta, elapsed)参数
     */
    addRenderCallback(callback) {
        if (typeof callback === 'function') {
            this.onRenderCallbacks.push(callback);
        }
    }

    /**
     * 移除渲染回调
     * @param {Function} callback - 要移除的回调函数
     */
    removeRenderCallback(callback) {
        const index = this.onRenderCallbacks.indexOf(callback);
        if (index > -1) {
            this.onRenderCallbacks.splice(index, 1);
        }
    }

    /**
     * 设置时间缩放系数
     * 控制整个场景的时间流速
     * @param {number} scale - 时间缩放值（1.0为正常速度）
     */
    setTimeScale(scale) {
        this.timeScale = Math.max(0.1, Math.min(10.0, scale));
    }

    /**
     * 获取当前时间缩放系数
     * @returns {number} 当前时间缩放值
     */
    getTimeScale() {
        return this.timeScale;
    }

    /**
     * 向场景添加对象
     * @param {THREE.Object3D} object - 要添加的3D对象
     */
    addToScene(object) {
        if (object instanceof THREE.Object3D) {
            this.scene.add(object);
        }
    }

    /**
     * 从场景移除对象
     * @param {THREE.Object3D} object - 要移除的3D对象
     */
    removeFromScene(object) {
        if (object instanceof THREE.Object3D) {
            this.scene.remove(object);
        }
    }

    /**
     * 清理资源
     * 销毁渲染器，停止动画循环
     */
    dispose() {
        this.stopRenderLoop();
        this.renderer.dispose();
        this.controls.dispose();
    }
}

export default SceneManager;
