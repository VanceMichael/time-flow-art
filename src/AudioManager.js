/**
 * 音频管理器模块 (AudioManager)
 * 
 * 职责：
 * - 使用Web Audio API生成舒缓的氛围音乐
 * - 响应时间流速变化，调整音乐节奏和音色
 * - 管理音频播放状态（播放/暂停）
 * - 提供沉浸式音频体验
 * 
 * 设计模式：单例模式、观察者模式
 */

class AudioManager {
    /**
     * 构造函数
     * @param {TimeController} timeController - 时间控制器实例
     */
    constructor(timeController) {
        this.timeController = timeController;
        
        // Web Audio API相关
        this.audioContext = null;
        this.masterGain = null;
        
        // 振荡器和效果器
        this.oscillators = [];
        this.lfo = null;
        this.delay = null;
        this.reverb = null;
        
        // 播放状态
        this.isPlaying = false;
        this.isInitialized = false;
        
        // 时间相关
        this.currentTimeScale = 1.0;
        this.baseTempo = 60;  // 基础速度（BPM）
        
        // 音符序列（舒缓的五声音阶）
        this.noteSequence = [
            261.63,  // C4
            293.66,  // D4
            329.63,  // E4
            392.00,  // G4
            440.00,  // A4
            523.25,  // C5
            587.33,  // D5
            659.25   // E5
        ];
        
        // 当前播放索引
        this.noteIndex = 0;
        this.nextNoteTime = 0;
        
        // DOM元素
        this.musicControl = null;
        this.musicIcon = null;
        
        // 初始化
        this.init();
    }

    /**
     * 初始化音频管理器
     */
    init() {
        // 查找UI元素
        this.musicControl = document.getElementById('music-control');
        this.musicIcon = document.getElementById('music-icon');
        
        // 绑定点击事件
        if (this.musicControl) {
            this.musicControl.addEventListener('click', () => {
                this.togglePlay();
            });
        }
        
        // 注册时间流速变化监听
        this.timeController.onTimeScaleChange((timeScale, style) => {
            this.onTimeScaleChange(timeScale, style);
        });
    }

    /**
     * 初始化Web Audio API
     * 需要用户交互后才能创建音频上下文
     */
    initAudioContext() {
        if (this.isInitialized) return;
        
        try {
            // 创建音频上下文
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            this.audioContext = new AudioContext();
            
            // 创建主增益节点（控制总音量）
            this.masterGain = this.audioContext.createGain();
            this.masterGain.gain.value = 0.3;
            this.masterGain.connect(this.audioContext.destination);
            
            // 创建延迟效果
            this.delay = this.audioContext.createDelay(5.0);
            this.delay.delayTime.value = 0.5;
            
            // 创建延迟反馈
            const delayFeedback = this.audioContext.createGain();
            delayFeedback.gain.value = 0.4;
            this.delay.connect(delayFeedback);
            delayFeedback.connect(this.delay);
            
            // 创建混响效果（使用卷积）
            this.createReverb();
            
            // 创建LFO（低频振荡器，用于调制）
            this.lfo = this.audioContext.createOscillator();
            this.lfo.type = 'sine';
            this.lfo.frequency.value = 0.1;  // 0.1Hz的缓慢调制
            
            const lfoGain = this.audioContext.createGain();
            lfoGain.gain.value = 5;  // 调制深度
            this.lfo.connect(lfoGain);
            
            this.lfo.start();
            
            this.isInitialized = true;
            
        } catch (error) {
            console.warn('Web Audio API不支持:', error);
        }
    }

    /**
     * 创建混响效果
     * 使用脉冲响应模拟自然混响
     */
    createReverb() {
        try {
            // 创建脉冲响应缓冲区
            const sampleRate = this.audioContext.sampleRate;
            const length = sampleRate * 3;  // 3秒的混响
            const impulse = this.audioContext.createBuffer(2, length, sampleRate);
            
            // 为每个声道生成脉冲响应
            for (let channel = 0; channel < 2; channel++) {
                const channelData = impulse.getChannelData(channel);
                
                for (let i = 0; i < length; i++) {
                    // 指数衰减的白噪声
                    const decay = Math.exp(-i / (sampleRate * 0.8));
                    channelData[i] = (Math.random() * 2 - 1) * decay;
                }
            }
            
            // 创建卷积节点
            this.reverb = this.audioContext.createConvolver();
            this.reverb.buffer = impulse;
            
            // 创建混响干湿比控制
            const reverbWet = this.audioContext.createGain();
            reverbWet.gain.value = 0.5;
            
            const reverbDry = this.audioContext.createGain();
            reverbDry.gain.value = 0.5;
            
            // 连接混响节点
            this.reverb.connect(reverbWet);
            reverbWet.connect(this.masterGain);
            reverbDry.connect(this.masterGain);
            
        } catch (error) {
            console.warn('创建混响失败:', error);
        }
    }

    /**
     * 时间流速变化处理
     * @param {number} timeScale - 新的时间缩放值
     * @param {Object} style - 新的风格配置
     */
    onTimeScaleChange(timeScale, style) {
        this.currentTimeScale = timeScale;
        
        // 根据时间流速调整音频参数
        if (this.isInitialized && this.isPlaying) {
            // 调整LFO频率
            if (this.lfo) {
                this.lfo.frequency.setTargetAtTime(
                    0.05 + timeScale * 0.05,
                    this.audioContext.currentTime,
                    0.1
                );
            }
            
            // 调整延迟时间
            if (this.delay) {
                const delayTime = Math.max(0.2, 0.8 - timeScale * 0.05);
                this.delay.delayTime.setTargetAtTime(
                    delayTime,
                    this.audioContext.currentTime,
                    0.1
                );
            }
            
            // 调整主音量（时间越快，音量稍微增大）
            if (this.masterGain) {
                const volume = 0.2 + (timeScale * 0.02);
                this.masterGain.gain.setTargetAtTime(
                    Math.min(0.5, volume),
                    this.audioContext.currentTime,
                    0.1
                );
            }
        }
    }

    /**
     * 切换播放状态
     */
    togglePlay() {
        if (!this.isInitialized) {
            this.initAudioContext();
        }
        
        if (this.isPlaying) {
            this.pause();
        } else {
            this.play();
        }
    }

    /**
     * 开始播放音乐
     */
    play() {
        if (!this.audioContext) {
            this.initAudioContext();
        }
        
        // 如果音频上下文被暂停，恢复它
        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
        
        this.isPlaying = true;
        this.nextNoteTime = this.audioContext.currentTime;
        
        // 更新UI
        this.updateUI();
        
        // 开始播放音符序列
        this.scheduleNotes();
        
        // 启动播放循环
        this.startPlaybackLoop();
    }

    /**
     * 暂停音乐
     */
    pause() {
        this.isPlaying = false;
        
        // 停止所有振荡器
        this.oscillators.forEach(osc => {
            try {
                osc.stop();
            } catch (e) {
                // 忽略已停止的振荡器
            }
        });
        this.oscillators = [];
        
        // 更新UI
        this.updateUI();
    }

    /**
     * 安排音符播放
     */
    scheduleNotes() {
        if (!this.isPlaying) return;
        
        const currentTime = this.audioContext.currentTime;
        
        // 提前安排音符（0.1秒窗口）
        while (this.nextNoteTime < currentTime + 0.1) {
            this.playNote(this.nextNoteTime);
            
            // 根据时间流速计算下一个音符的时间
            const tempoMultiplier = this.currentTimeScale;
            const noteInterval = 60 / (this.baseTempo * tempoMultiplier);
            
            // 添加一些随机变化
            const variation = (Math.random() - 0.5) * 0.2;
            this.nextNoteTime += noteInterval + variation;
        }
    }

    /**
     * 播放单个音符
     * @param {number} time - 播放时间
     */
    playNote(time) {
        if (!this.audioContext) return;
        
        // 从序列中选择音符
        const baseFreq = this.noteSequence[this.noteIndex % this.noteSequence.length];
        
        // 有时候添加一个和声
        const useHarmony = Math.random() > 0.6;
        
        // 创建主音符振荡器
        this.createTone(baseFreq, time, 1.0);
        
        // 如果需要，创建和声
        if (useHarmony) {
            const harmonyFreq = baseFreq * (Math.random() > 0.5 ? 1.5 : 1.25);
            this.createTone(harmonyFreq, time, 0.3);
        }
        
        // 移动到下一个音符
        this.noteIndex++;
        
        // 有时候跳过一些音符，创造呼吸感
        if (Math.random() > 0.8) {
            this.noteIndex++;
        }
    }

    /**
     * 创建单个音色
     * @param {number} frequency - 频率
     * @param {number} time - 开始时间
     * @param {number} volume - 音量
     */
    createTone(frequency, time, volume) {
        // 创建振荡器
        const oscillator = this.audioContext.createOscillator();
        
        // 选择波形（根据时间流速变化）
        if (this.currentTimeScale < 1.0) {
            oscillator.type = 'sine';  // 慢速：正弦波，更柔和
        } else if (this.currentTimeScale > 2.0) {
            oscillator.type = 'triangle';  // 快速：三角波，更明亮
        } else {
            oscillator.type = 'sine';  // 正常速度：正弦波
        }
        
        // 设置频率（带一点微调）
        const detune = (Math.random() - 0.5) * 10;  // ±5音分的微调
        oscillator.frequency.value = frequency;
        oscillator.detune.value = detune;
        
        // 创建包络
        const envelope = this.audioContext.createGain();
        
        // 音量根据时间流速调整
        const adjustedVolume = volume * (0.8 + this.currentTimeScale * 0.1);
        
        // ADSR包络
        envelope.gain.setValueAtTime(0, time);
        envelope.gain.linearRampToValueAtTime(adjustedVolume, time + 0.1);  // Attack
        envelope.gain.exponentialRampToValueAtTime(0.001, time + 3.0);      // Release
        
        // 创建滤波器
        const filter = this.audioContext.createBiquadFilter();
        filter.type = 'lowpass';
        
        // 根据时间流速调整滤波频率
        const filterFreq = 800 + (this.currentTimeScale * 200);
        filter.frequency.value = filterFreq;
        filter.Q.value = 1.0;
        
        // 连接节点
        oscillator.connect(filter);
        filter.connect(envelope);
        
        // 连接到效果器链
        envelope.connect(this.delay);
        
        if (this.reverb) {
            envelope.connect(this.reverb);
        }
        
        envelope.connect(this.masterGain);
        
        // 启动振荡器
        oscillator.start(time);
        oscillator.stop(time + 4.0);
        
        // 保存引用以便清理
        this.oscillators.push(oscillator);
    }

    /**
     * 启动播放循环
     */
    startPlaybackLoop() {
        const loop = () => {
            if (!this.isPlaying) return;
            
            // 安排音符
            this.scheduleNotes();
            
            // 继续循环
            requestAnimationFrame(loop);
        };
        
        loop();
    }

    /**
     * 更新UI状态
     */
    updateUI() {
        if (this.musicIcon) {
            if (this.isPlaying) {
                this.musicIcon.classList.add('playing');
                this.musicIcon.classList.remove('paused');
            } else {
                this.musicIcon.classList.remove('playing');
                this.musicIcon.classList.add('paused');
            }
        }
    }

    /**
     * 获取播放状态
     * @returns {boolean} 是否正在播放
     */
    getIsPlaying() {
        return this.isPlaying;
    }

    /**
     * 清理资源
     */
    dispose() {
        this.pause();
        
        if (this.audioContext) {
            this.audioContext.close();
        }
        
        if (this.musicControl) {
            this.musicControl.removeEventListener('click', this.togglePlay);
        }
    }
}

export default AudioManager;
