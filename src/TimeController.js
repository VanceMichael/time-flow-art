/**
 * 时间控制器模块 (TimeController)
 * 
 * 职责：
 * - 管理全局时间流速
 * - 处理用户输入（鼠标滚轮）来调节时间流速
 * - 定义不同时间流速对应的视觉风格
 * - 提供时间流速变化的回调机制
 * 
 * 设计模式：观察者模式（通过回调实现）
 */

class TimeController {
    /**
     * 构造函数
     * @param {SceneManager} sceneManager - 场景管理器实例
     */
    constructor(sceneManager) {
        this.sceneManager = sceneManager;
        
        // 时间流速相关参数
        this.timeScale = 1.0;           // 当前时间缩放值
        this.minTimeScale = 0.1;        // 最小时间流速
        this.maxTimeScale = 10.0;       // 最大时间流速
        this.sensitivity = 0.001;       // 滚轮灵敏度
        
        // 平滑过渡参数
        this.targetTimeScale = 1.0;     // 目标时间缩放值
        this.smoothFactor = 0.1;        // 平滑过渡因子
        
        // 累积时间（用于显示时分秒，已乘以timeScale）
        // 与Clock3D.js保持一致，确保时间显示和时钟转动同步
        this.accumulatedTime = 0;
        
        // 时间流速风格定义
        // 不同时间流速对应不同的视觉效果
        this.speedStyles = {
            // 极慢流速：深沉、神秘的蓝色调
            verySlow: {
                min: 0.1,
                max: 0.5,
                color: { r: 0.1, g: 0.2, b: 0.6 },
                particleSpeed: 0.3,
                trailLength: 0.8,
                glowIntensity: 0.3
            },
            // 慢速：宁静的蓝绿色
            slow: {
                min: 0.5,
                max: 0.9,
                color: { r: 0.1, g: 0.4, b: 0.5 },
                particleSpeed: 0.6,
                trailLength: 0.6,
                glowIntensity: 0.5
            },
            // 正常速度：温暖的金黄色
            normal: {
                min: 0.9,
                max: 1.1,
                color: { r: 1.0, g: 0.8, b: 0.3 },
                particleSpeed: 1.0,
                trailLength: 0.4,
                glowIntensity: 0.7
            },
            // 快速：活力的橙色
            fast: {
                min: 1.1,
                max: 3.0,
                color: { r: 1.0, g: 0.5, b: 0.2 },
                particleSpeed: 1.5,
                trailLength: 0.3,
                glowIntensity: 0.9
            },
            // 极快：激情的红色
            veryFast: {
                min: 3.0,
                max: 10.0,
                color: { r: 1.0, g: 0.2, b: 0.2 },
                particleSpeed: 2.5,
                trailLength: 0.2,
                glowIntensity: 1.0
            }
        };
        
        // 回调函数列表（观察者模式）
        this.onTimeScaleChangeCallbacks = [];
        
        // DOM元素引用
        this.speedDisplay = null;
        
        // 初始化
        this.init();
    }

    /**
     * 初始化时间控制器
     * 设置事件监听和UI绑定
     */
    init() {
        // 绑定鼠标滚轮事件
        this.bindMouseWheel();
        
        // 查找UI元素
        this.speedDisplay = document.getElementById('speed-value');
        this.timeDisplay = document.getElementById('time-display');
        
        // 将更新函数注册到场景渲染循环
        this.sceneManager.addRenderCallback((delta, elapsed) => {
            this.update(delta, elapsed);
        });
    }

    /**
     * 绑定鼠标滚轮事件
     * 处理用户通过滚轮调节时间流速
     */
    bindMouseWheel() {
        // 使用passive: false以允许preventDefault
        const wheelHandler = (event) => {
            event.preventDefault();
            
            // 根据滚轮方向调整目标时间流速
            // deltaY > 0 表示向下滚动（减慢时间）
            // deltaY < 0 表示向上滚动（加快时间）
            const delta = event.deltaY * this.sensitivity;
            this.targetTimeScale -= delta;
            
            // 限制时间流速范围
            this.targetTimeScale = Math.max(
                this.minTimeScale,
                Math.min(this.maxTimeScale, this.targetTimeScale)
            );
        };
        
        // 添加事件监听
        window.addEventListener('wheel', wheelHandler, { passive: false });
        
        // 保存事件处理函数引用，以便清理
        this.wheelHandler = wheelHandler;
    }

    /**
     * 每帧更新函数
     * 平滑过渡时间流速，更新UI显示
     * @param {number} delta - 时间增量（秒）
     * @param {number} elapsed - 经过的总时间（秒）
     */
    update(delta, elapsed) {
        // 累积时间（与Clock3D.js保持一致）
        // delta已经乘以了timeScale，所以直接累积
        this.accumulatedTime += delta;
        
        // 平滑过渡到目标时间流速
        // 使用线性插值(LERP)实现平滑效果
        this.timeScale += (this.targetTimeScale - this.timeScale) * this.smoothFactor;
        
        // 更新场景管理器的时间缩放
        this.sceneManager.setTimeScale(this.timeScale);
        
        // 更新UI显示
        this.updateUI();
        
        // 触发时间流速变化回调
        this.notifyTimeScaleChange();
        
        // 更新时间显示（使用累积时间，已乘以timeScale）
        this.updateTimeDisplay(this.accumulatedTime);
    }

    /**
     * 更新UI显示
     * 显示当前时间流速
     */
    updateUI() {
        if (this.speedDisplay) {
            // 格式化显示，保留一位小数
            this.speedDisplay.textContent = `${this.timeScale.toFixed(1)}x`;
            
            // 根据时间流速改变文字颜色
            const style = this.getCurrentStyle();
            const colorHex = this.rgbToHex(
                Math.floor(style.color.r * 255),
                Math.floor(style.color.g * 255),
                Math.floor(style.color.b * 255)
            );
            this.speedDisplay.style.color = colorHex;
        }
    }

    /**
     * 更新时间显示
     * @param {number} elapsed - 经过的时间（秒）
     */
    updateTimeDisplay(elapsed) {
        if (this.timeDisplay) {
            // 将秒数转换为时分秒格式
            const totalSeconds = Math.floor(elapsed);
            const hours = Math.floor(totalSeconds / 3600);
            const minutes = Math.floor((totalSeconds % 3600) / 60);
            const seconds = totalSeconds % 60;
            
            // 格式化显示（补零）
            const timeString = 
                `${hours.toString().padStart(2, '0')}:` +
                `${minutes.toString().padStart(2, '0')}:` +
                `${seconds.toString().padStart(2, '0')}`;
            
            this.timeDisplay.textContent = timeString;
        }
    }

    /**
     * 获取当前时间流速对应的风格配置
     * @returns {Object} 风格配置对象
     */
    getCurrentStyle() {
        // 遍历所有风格定义，找到匹配当前时间流速的风格
        for (const [key, style] of Object.entries(this.speedStyles)) {
            if (this.timeScale >= style.min && this.timeScale <= style.max) {
                return style;
            }
        }
        
        // 默认返回正常速度风格
        return this.speedStyles.normal;
    }

    /**
     * 获取插值后的当前风格
     * 在不同风格之间进行平滑过渡
     * @returns {Object} 插值后的风格配置
     */
    getInterpolatedStyle() {
        const currentStyle = this.getCurrentStyle();
        const nextStyle = this.getNextStyle();
        
        if (!nextStyle) {
            return currentStyle;
        }
        
        // 计算在当前风格区间内的位置比例
        const range = currentStyle.max - currentStyle.min;
        const position = (this.timeScale - currentStyle.min) / range;
        
        // 使用平滑插值
        const t = this.smoothstep(0, 1, position);
        
        // 插值各个属性
        return {
            color: {
                r: this.lerp(currentStyle.color.r, nextStyle.color.r, t),
                g: this.lerp(currentStyle.color.g, nextStyle.color.g, t),
                b: this.lerp(currentStyle.color.b, nextStyle.color.b, t)
            },
            particleSpeed: this.lerp(currentStyle.particleSpeed, nextStyle.particleSpeed, t),
            trailLength: this.lerp(currentStyle.trailLength, nextStyle.trailLength, t),
            glowIntensity: this.lerp(currentStyle.glowIntensity, nextStyle.glowIntensity, t)
        };
    }

    /**
     * 获取下一个风格（用于插值）
     * @returns {Object|null} 下一个风格或null
     */
    getNextStyle() {
        const styles = Object.values(this.speedStyles);
        const currentIndex = styles.findIndex(
            style => this.timeScale >= style.min && this.timeScale <= style.max
        );
        
        if (currentIndex < styles.length - 1) {
            return styles[currentIndex + 1];
        }
        
        return null;
    }

    /**
     * 线性插值
     * @param {number} a - 起始值
     * @param {number} b - 结束值
     * @param {number} t - 插值因子(0-1)
     * @returns {number} 插值结果
     */
    lerp(a, b, t) {
        return a + (b - a) * t;
    }

    /**
     * 平滑插值函数
     * 创建更自然的过渡效果
     * @param {number} edge0 - 下边界
     * @param {number} edge1 - 上边界
     * @param {number} x - 输入值
     * @returns {number} 平滑插值结果
     */
    smoothstep(edge0, edge1, x) {
        const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
        return t * t * (3 - 2 * t);
    }

    /**
     * RGB转十六进制颜色
     * @param {number} r - 红色分量(0-255)
     * @param {number} g - 绿色分量(0-255)
     * @param {number} b - 蓝色分量(0-255)
     * @returns {string} 十六进制颜色字符串
     */
    rgbToHex(r, g, b) {
        return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
    }

    /**
     * 注册时间流速变化回调
     * @param {Function} callback - 回调函数，接收(timeScale, style)参数
     */
    onTimeScaleChange(callback) {
        if (typeof callback === 'function') {
            this.onTimeScaleChangeCallbacks.push(callback);
        }
    }

    /**
     * 通知所有观察者时间流速已变化
     */
    notifyTimeScaleChange() {
        const style = this.getInterpolatedStyle();
        this.onTimeScaleChangeCallbacks.forEach(callback => {
            callback(this.timeScale, style);
        });
    }

    /**
     * 直接设置时间流速
     * @param {number} scale - 时间缩放值
     */
    setTimeScale(scale) {
        this.targetTimeScale = Math.max(
            this.minTimeScale,
            Math.min(this.maxTimeScale, scale)
        );
    }

    /**
     * 获取当前时间流速
     * @returns {number} 当前时间缩放值
     */
    getTimeScale() {
        return this.timeScale;
    }

    /**
     * 重置时间流速到默认值
     * 同时重置累积时间，确保时间显示从零开始
     */
    reset() {
        this.targetTimeScale = 1.0;
        this.accumulatedTime = 0;  // 重置累积时间
    }

    /**
     * 清理资源
     * 移除事件监听
     */
    dispose() {
        if (this.wheelHandler) {
            window.removeEventListener('wheel', this.wheelHandler);
        }
    }
}

export default TimeController;
