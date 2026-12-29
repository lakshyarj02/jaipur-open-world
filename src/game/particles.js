import * as THREE from 'three';

// Lightweight pooled particle system for tire smoke, dust, nitro flames, sparks, and confetti
export class ParticleSystem {
  constructor(scene, maxCount = 340) {
    this.maxCount = maxCount;
    this.particles = [];

    const positions = new Float32Array(maxCount * 3);
    const colors = new Float32Array(maxCount * 3);

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const texCanvas = document.createElement('canvas');
    texCanvas.width = 64;
    texCanvas.height = 64;
    const ctx = texCanvas.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.6)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);

    const spriteTex = new THREE.CanvasTexture(texCanvas);

    this.material = new THREE.PointsMaterial({
      size: 1.5,
      map: spriteTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.NormalBlending,
      sizeAttenuation: true,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    scene.add(this.points);

    for (let i = 0; i < maxCount; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 1,
        x: 0, y: -999, z: 0,
        vx: 0, vy: 0, vz: 0,
        r: 1, g: 1, b: 1,
        gravity: 0,
      });
    }
    this.cursor = 0;
  }

  spawn({ x, y, z, vx = 0, vy = 1, vz = 0, life = 0.6, color = 0xe8dfd5, gravity = 0.5 }) {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % this.maxCount;
    const c = new THREE.Color(color);
    p.active = true;
    p.life = life;
    p.maxLife = life;
    p.x = x; p.y = y; p.z = z;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.r = c.r; p.g = c.g; p.b = c.b;
    p.gravity = gravity;
  }

  emitSmoke(pos, count = 2, tint = 0xe6dcd0) {
    for (let i = 0; i < count; i++) {
      this.spawn({
        x: pos.x + (Math.random() - 0.5) * 0.4,
        y: pos.y + 0.15,
        z: pos.z + (Math.random() - 0.5) * 0.4,
        vx: (Math.random() - 0.5) * 2.0,
        vy: 0.9 + Math.random() * 1.4,
        vz: (Math.random() - 0.5) * 2.0,
        life: 0.45 + Math.random() * 0.35,
        color: tint,
        gravity: -0.4,
      });
    }
  }

  emitSparks(pos, count = 8) {
    for (let i = 0; i < count; i++) {
      this.spawn({
        x: pos.x,
        y: pos.y + 0.4,
        z: pos.z,
        vx: (Math.random() - 0.5) * 9,
        vy: 2.5 + Math.random() * 5,
        vz: (Math.random() - 0.5) * 9,
        life: 0.22 + Math.random() * 0.2,
        color: Math.random() > 0.35 ? 0xffb84d : 0xffffff,
        gravity: 16,
      });
    }
  }

  emitConfetti(pos, count = 70) {
    const palette = [0xf5ca74, 0xd85a4a, 0x2ea6a6, 0xffffff, 0xf0a43b];
    for (let i = 0; i < count; i++) {
      this.spawn({
        x: pos.x + (Math.random() - 0.5) * 14,
        y: pos.y + 4 + Math.random() * 6,
        z: pos.z + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 10,
        vy: 4 + Math.random() * 10,
        vz: (Math.random() - 0.5) * 10,
        life: 2.2 + Math.random() * 1.4,
        color: palette[i % palette.length],
        gravity: 5.5,
      });
    }
  }

  update(dt) {
    const posArr = this.geometry.attributes.position.array;
    const colArr = this.geometry.attributes.color.array;

    for (let i = 0; i < this.maxCount; i++) {
      const p = this.particles[i];
      const idx = i * 3;
      if (!p.active) {
        posArr[idx] = 0;
        posArr[idx + 1] = -999;
        posArr[idx + 2] = 0;
        continue;
      }

      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        posArr[idx + 1] = -999;
        continue;
      }

      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const fade = p.life / p.maxLife;
      posArr[idx] = p.x;
      posArr[idx + 1] = p.y;
      posArr[idx + 2] = p.z;
      colArr[idx] = p.r * fade;
      colArr[idx + 1] = p.g * fade;
      colArr[idx + 2] = p.b * fade;
    }

    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
  }
}
