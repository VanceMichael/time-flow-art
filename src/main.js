/**
 * 主应用入口文件 (main.js)
 * 
 * 职责：
 * - 初始化所有模块并协调它们之间的交互
 * - 管理应用的生命周期
 * - 处理全局事件和错误
 * 
 * 设计模式：门面模式（提供统一的应用接口）
 */

import SceneManager from './SceneManager.js';
import TimeController from './TimeController.js';
import ParticleSystem from './ParticleSystem.js';
import Clock3D from './Clock3D.js';
import AudioManager from './AudioManager.js';

/**
 * 应用主类
 * 作为所有模块的协调者和门面
 */
class TimeFlowArt {
    /**
     * 构造函数
     */
    constructor() {
        // 模块引用
        this.sceneManager = null;
        this.timeController = null;
        this.particleSystem = null;
        this.clock3D = null;
        this.audioManager = null;
        
        // 应用状态
        this.isInitialized = false;
        this.isRunning = false;
        
        // 容器元素
        this.container = null;
    }

    /**
     * 初始化应用
     * 创建并配置所有模块
     */
    async init() {
        console.log('🎨 初始化「时间流逝」互动艺术作品...');
        
        try {
            // 获取容器元素
            this.container = document.getElementById('canvas-container');
            
            if (!this.container) {
                throw new Error('找不到canvas容器元素');
            }
            
            // 1. 初始化场景管理器
            console.log('  → 创建场景管理器...');
            this.sceneManager = new SceneManager(this.container);
            
            // 2. 初始化时间控制器
            console.log('  → 创建时间控制器...');
            this.timeController = new TimeController(this.sceneManager);
            
            // 3. 初始化粒子系统
            console.log('  → 创建粒子系统...');
            this.particleSystem = new ParticleSystem(
                this.sceneManager,
                this.timeController
            );
            
            // 4. 初始化3D时钟
            console.log('  → 创建3D时钟模型...');
            this.clock3D = new Clock3D(
                this.sceneManager,
                this.timeController
            );
            
            // 5. 初始化音频管理器
            console.log('  → 创建音频管理器...');
            this.audioManager = new AudioManager(this.timeController);
            
            // 设置模块间的联动
            this.setupModuleInteractions();
            
            // 添加全局事件监听
            this.setupGlobalEvents();
            
            this.isInitialized = true;
            this.isRunning = true;
            
            console.log('✅ 「时间流逝」互动艺术作品初始化完成！');
            console.log('📖 操作说明：');
            console.log('   - 鼠标滚轮：调节时间流速 (0.1x ~ 10.0x)');
            console.log('   - 鼠标拖动：旋转视角');
            console.log('   - 右下角按钮：播放/暂停背景音乐');
            
            // 显示欢迎信息
            this.showWelcomeMessage();
            
        } catch (error) {
            console.error('❌ 应用初始化失败:', error);
            this.handleError(error);
        }
    }

    /**
     * 设置模块间的交互
     * 建立模块之间的联动关系
     */
    setupModuleInteractions() {
        // 时间流速变化时的联动效果
        this.timeController.onTimeScaleChange((timeScale, style) => {
            // 可以在这里添加额外的联动效果
            // 例如：根据时间流速调整相机距离、光照强度等
        });
    }

    /**
     * 设置全局事件监听
     */
    setupGlobalEvents() {
        // 页面可见性变化
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                // 页面隐藏时暂停某些效果
                this.onPageHide();
            } else {
                // 页面显示时恢复
                this.onPageShow();
            }
        });
        
        // 键盘事件
        document.addEventListener('keydown', (event) => {
            this.handleKeyPress(event);
        });
        
        // 窗口焦点变化
        window.addEventListener('blur', () => {
            // 可以在这里添加失焦时的处理
        });
        
        window.addEventListener('focus', () => {
            // 可以在这里添加获得焦点时的处理
        });
    }

    /**
     * 处理键盘事件
     * @param {KeyboardEvent} event - 键盘事件对象
     */
    handleKeyPress(event) {
        switch (event.key.toLowerCase()) {
            case ' ':
                // 空格键：播放/暂停音乐
                event.preventDefault();
                if (this.audioManager) {
                    this.audioManager.togglePlay();
                }
                break;
                
            case 'r':
                // R键：重置时间流速
                event.preventDefault();
                if (this.timeController) {
                    this.timeController.reset();
                    console.log('⏱️  时间流速已重置为 1.0x');
                }
                break;
                
            case '0':
            case '1':
            case '2':
            case '3':
            case '4':
            case '5':
            case '6':
            case '7':
            case '8':
            case '9':
                // 数字键：快速设置时间流速
                const speed = parseInt(event.key) || 1;
                if (this.timeController) {
                    this.timeController.setTimeScale(speed);
                    console.log(`⏱️  时间流速已设置为 ${speed}.0x`);
                }
                break;
        }
    }

    /**
     * 页面隐藏时的处理
     */
    onPageHide() {
        // 可以在这里暂停一些消耗性能的效果
    }

    /**
     * 页面显示时的处理
     */
    onPageShow() {
        // 恢复效果
    }

    /**
     * 显示欢迎信息
     * 创建一个临时的欢迎提示
     */
    showWelcomeMessage() {
        // 创建一个临时的提示元素
        const welcome = document.createElement('div');
        welcome.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: rgba(0, 0, 0, 0.8);
            color: #fff;
            padding: 30px 50px;
            border-radius: 12px;
            text-align: center;
            z-index: 1000;
            backdrop-filter: blur(10px);
            border: 1px solid rgba(255, 255, 255, 0.1);
            opacity: 0;
            transition: opacity 0.5s ease;
            pointer-events: none;
        `;
        
        welcome.innerHTML = `
            <h2 style="margin: 0 0 15px 0; font-weight: 300; letter-spacing: 3px;">时间流逝</h2>
            <p style="margin: 5px 0; opacity: 0.8; font-size: 14px;">滚动鼠标滚轮体验不同的时间流速</p>
            <p style="margin: 5px 0; opacity: 0.6; font-size: 12px;">拖动鼠标旋转视角</p>
        `;
        
        document.body.appendChild(welcome);
        
        // 淡入
        setTimeout(() => {
            welcome.style.opacity = '1';
        }, 100);
        
        // 3秒后淡出
        setTimeout(() => {
            welcome.style.opacity = '0';
            setTimeout(() => {
                if (welcome.parentNode) {
                    welcome.parentNode.removeChild(welcome);
                }
            }, 500);
        }, 4000);
    }

    /**
     * 处理错误
     * @param {Error} error - 错误对象
     */
    handleError(error) {
        // 创建错误提示
        const errorDiv = document.createElement('div');
        errorDiv.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: rgba(255, 50, 50, 0.9);
            color: #fff;
            padding: 30px;
            border-radius: 8px;
            text-align: center;
            z-index: 9999;
            max-width: 80%;
        `;
        
        errorDiv.innerHTML = `
            <h3>应用初始化失败</h3>
            <p>${error.message}</p>
            <p style="font-size: 12px; opacity: 0.8; margin-top: 15px;">
                请确保您的浏览器支持WebGL和Three.js
            </p>
        `;
        
        document.body.appendChild(errorDiv);
    }

    /**
     * 销毁应用
     * 清理所有资源
     */
    destroy() {
        console.log('🔄 销毁「时间流逝」互动艺术作品...');
        
        this.isRunning = false;
        
        // 按顺序销毁各个模块
        if (this.audioManager) {
            this.audioManager.dispose();
        }
        
        if (this.clock3D) {
            this.clock3D.dispose();
        }
        
        if (this.particleSystem) {
            this.particleSystem.dispose();
        }
        
        if (this.timeController) {
            this.timeController.dispose();
        }
        
        if (this.sceneManager) {
            this.sceneManager.dispose();
        }
        
        this.isInitialized = false;
        
        console.log('✅ 应用已完全销毁');
    }

    /**
     * 获取模块引用
     * 供调试使用
     */
    getModules() {
        return {
            sceneManager: this.sceneManager,
            timeController: this.timeController,
            particleSystem: this.particleSystem,
            clock3D: this.clock3D,
            audioManager: this.audioManager
        };
    }
}

// 全局应用实例
let app = null;

/**
 * 页面加载完成后初始化应用
 */
document.addEventListener('DOMContentLoaded', async () => {
    // 创建并初始化应用
    app = new TimeFlowArt();
    await app.init();
    
    // 将应用实例暴露到全局（便于调试）
    window.timeFlowArt = app;
    window.getModules = () => app.getModules();
});

/**
 * 页面卸载时清理资源
 */
window.addEventListener('beforeunload', () => {
    if (app) {
        app.destroy();
    }
});

// 导出应用类（供模块使用）
export default TimeFlowArt;
