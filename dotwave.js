
class DotwaveImages {
  constructor(containerSelector, options = {}) {
    this.container = typeof containerSelector === 'string'
      ? document.querySelector(containerSelector)
      : containerSelector;

    if (!this.container) {
      console.error('DotwaveImages: Container não encontrado.');
      return;
    }

    
    this.options = Object.assign({
      images: [],               
      dotSize: 36,              
      gap: 60,                  
      waveSpeed: 0.03,          
      waveAmplitude: 10,        
      mouseRadius: 150,         
      mouseForce: 40,           
      repel: true,              
      borderColor: '#ffffff',   
      borderWidth: 2,           
      fallbackColor: '#cccccc'  
    }, options);

    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.container.appendChild(this.canvas);

    this.dots = [];
    this.loadedImages = [];
    this.mouse = { x: -9999, y: -9999 };
    this.time = 0;
    this.animationFrameId = null;

    this.init();
  }

  async init() {
    await this.preloadImages();
    this.resize();
    this.bindEvents();
    this.animate();
  }

  preloadImages() {
    const promises = this.options.images.map((src) => {
      return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'Anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => {
          console.warn(`DotwaveImages: Falha ao carregar imagem -> ${src}`);
          resolve(null);
        };
        img.src = src;
      });
    });

    return Promise.all(promises).then((results) => {
      this.loadedImages = results.filter((img) => img !== null);
    });
  }

  
  createDots() {
    this.dots = [];
    const { gap, dotSize } = this.options;
    const cols = Math.ceil(this.width / gap) + 1;
    const rows = Math.ceil(this.height / gap) + 1;

    
    const offsetX = (this.width - (cols - 1) * gap) / 2;
    const offsetY = (this.height - (rows - 1) * gap) / 2;

    let imgIndex = 0;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const originX = offsetX + c * gap;
        const originY = offsetY + r * gap;

        
        const image = this.loadedImages.length > 0
          ? this.loadedImages[imgIndex % this.loadedImages.length]
          : null;

        imgIndex++;

        this.dots.push({
          originX,
          originY,
          x: originX,
          y: originY,
          vx: 0,
          vy: 0,
          radius: dotSize / 2,
          phase: (c + r) * 0.4, 
          image
        });
      }
    }
  }

  resize() {
    const rect = this.container.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    this.width = rect.width;
    this.height = rect.height;

    this.canvas.width = this.width * dpr;
    this.canvas.height = this.height * dpr;
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;

    this.ctx.scale(dpr, dpr);
    this.createDots();
  }

  bindEvents() {
    this.onResize = () => this.resize();
    this.onMouseMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - rect.left;
      this.mouse.y = e.clientY - rect.top;
    };
    this.onMouseLeave = () => {
      this.mouse.x = -9999;
      this.mouse.y = -9999;
    };

    window.addEventListener('resize', this.onResize);
    this.canvas.addEventListener('mousemove', this.onMouseMove);
    this.canvas.addEventListener('mouseleave', this.onMouseLeave);
  }

  update() {
    this.time += this.options.waveSpeed;
    const { waveAmplitude, mouseRadius, mouseForce, repel } = this.options;

    for (let i = 0; i < this.dots.length; i++) {
      const dot = this.dots[i];

      
      const waveX = Math.cos(this.time + dot.phase) * waveAmplitude;
      const waveY = Math.sin(this.time + dot.phase) * waveAmplitude;

      const targetX = dot.originX + waveX;
      const targetY = dot.originY + waveY;

      
      const dx = dot.x - this.mouse.x;
      const dy = dot.y - this.mouse.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      let forceX = 0;
      let forceY = 0;

      if (dist < mouseRadius && dist > 0) {
        const force = (1 - dist / mouseRadius) * mouseForce;
        const direction = repel ? 1 : -1;
        forceX = (dx / dist) * force * direction;
        forceY = (dy / dist) * force * direction;
      }

      
      dot.vx += (targetX + forceX - dot.x) * 0.1;
      dot.vy += (targetY + forceY - dot.y) * 0.1;
      dot.vx *= 0.82; 
      dot.vy *= 0.82;

      dot.x += dot.vx;
      dot.y += dot.vy;
    }
  }

  draw() {
    this.ctx.clearRect(0, 0, this.width, this.height);
    const { borderColor, borderWidth, fallbackColor } = this.options;

    for (let i = 0; i < this.dots.length; i++) {
      const dot = this.dots[i];

      this.ctx.save();
      this.ctx.beginPath();
      this.ctx.arc(dot.x, dot.y, dot.radius, 0, Math.PI * 2);
      this.ctx.closePath();

      if (dot.image) {
        
        this.ctx.clip();

        const size = dot.radius * 2;
        const imgRatio = dot.image.width / dot.image.height;
        let drawW = size;
        let drawH = size;
        let offsetX = 0;
        let offsetY = 0;

        if (imgRatio > 1) {
          drawW = size * imgRatio;
          offsetX = -(drawW - size) / 2;
        } else {
          drawH = size / imgRatio;
          offsetY = -(drawH - size) / 2;
        }

        this.ctx.drawImage(
          dot.image,
          dot.x - dot.radius + offsetX,
          dot.y - dot.radius + offsetY,
          drawW,
          drawH
        );
      } else {
        this.ctx.fillStyle = fallbackColor;
        this.ctx.fill();
      }

      this.ctx.restore();

      
      if (borderColor && borderWidth > 0) {
        this.ctx.beginPath();
        this.ctx.arc(dot.x, dot.y, dot.radius, 0, Math.PI * 2);
        this.ctx.strokeStyle = borderColor;
        this.ctx.lineWidth = borderWidth;
        this.ctx.stroke();
      }
    }
  }

  animate() {
    this.update();
    this.draw();
    this.animationFrameId = requestAnimationFrame(() => this.animate());
  }

  destroy() {
    cancelAnimationFrame(this.animationFrameId);
    window.removeEventListener('resize', this.onResize);
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mouseleave', this.onMouseLeave);
    this.canvas.remove();
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = DotwaveImages;
  }
