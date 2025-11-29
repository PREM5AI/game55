const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

// Audio
const shootSound = document.getElementById('shootSound');
const zombieDieSound = document.getElementById('zombieDieSound');
const hurtSound = document.getElementById('hurtSound');
const backgroundMusic = document.getElementById('backgroundMusic');

// Game state
let score = 0, health = 100, wave = 1, gameOver = false;
const keys = {};
const mouse = { x: 0, y: 0, down: false };

// Player
const player = { x: 400, y: 300, size: 20, speed: 5, angle: 0 };

// Arrays
let zombies = [], bullets = [], particles = [];

// Input handling
window.addEventListener('keydown', e => keys[e.key.toLowerCase()] = true);
window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
canvas.addEventListener('mousemove', e => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
});
canvas.addEventListener('mousedown', () => mouse.down = true);
canvas.addEventListener('mouseup', () => mouse.down = false);

// Zombie class
class Zombie {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.size = 15 + Math.random() * 10;
        this.speed = 0.5 + wave * 0.2;
        this.health = 2 + wave;
        this.angle = 0;
        this.color = '#0a0';
    }
    update() {
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > 0) {
            this.angle = Math.atan2(dy, dx);
            this.x += Math.cos(this.angle) * this.speed;
            this.y += Math.sin(this.angle) * this.speed;
        }
    }
    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);
        ctx.fillStyle = '#2a2';
        ctx.fillRect(-this.size/2, -this.size/2, this.size, this.size);
        ctx.fillStyle = '#080';
        ctx.fillRect(-this.size/3, -this.size, this.size * 2/3, this.size/2);
        ctx.fillStyle = '#f00';
        ctx.fillRect(-this.size/4, -this.size + 2, 3, 3);
        ctx.fillRect(this.size/4 - 3, -this.size + 2, 3, 3);
        ctx.restore();
    }
}

// Bullet class
class Bullet {
    constructor(x, y, angle) {
        this.x = x;
        this.y = y;
        this.vx = Math.cos(angle) * 12;
        this.vy = Math.sin(angle) * 12;
        this.life = 100;
    }
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life--;
    }
    draw() {
        ctx.fillStyle = '#ff0';
        ctx.beginPath();
        ctx.arc(this.x, this.y, 3, 0, Math.PI * 2);
        ctx.fill();
    }
}

// Particle class
class Particle {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.vx = (Math.random() - 0.5) * 10;
        this.vy = (Math.random() - 0.5) * 10;
        this.life = 30;
        this.size = Math.random() * 4 + 2;
    }
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += 0.2;
        this.life--;
        this.size *= 0.98;
    }
    draw() {
        ctx.save();
        ctx.globalAlpha = this.life / 30;
        ctx.fillStyle = '#f44';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

// Spawn zombies
function spawnZombies(count) {
    for (let i = 0; i < count; i++) {
        const side = Math.floor(Math.random() * 4);
        let x, y;
        if (side === 0) { x = Math.random() * canvas.width; y = -50; }
        else if (side === 1) { x = canvas.width + 50; y = Math.random() * canvas.height; }
        else if (side === 2) { x = Math.random() * canvas.width; y = canvas.height + 50; }
        else { x = -50; y = Math.random() * canvas.height; }
        zombies.push(new Zombie(x, y));
    }
}

// Update game
function update() {
    if (gameOver) return;

    // Player movement
    if (keys['w']) player.y = Math.max(player.size, player.y - player.speed);
    if (keys['s']) player.y = Math.min(canvas.height - player.size, player.y + player.speed);
    if (keys['a']) player.x = Math.max(player.size, player.x - player.speed);
    if (keys['d']) player.x = Math.min(canvas.width - player.size, player.x + player.speed);

    // Aim and shoot
    player.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
    if (mouse.down && bullets.length < 10) {
        bullets.push(new Bullet(
            player.x + Math.cos(player.angle) * 25,
            player.y + Math.sin(player.angle) * 25,
            player.angle
        ));
        shootSound.currentTime = 0;
        shootSound.play().catch(() => {});
        mouse.down = false;
    }

    // Update bullets
    bullets = bullets.filter(b => {
        b.update();
        return b.life > 0 && b.x > -50 && b.x < canvas.width + 50 && b.y > -50 && b.y < canvas.height + 50;
    });

    // Update zombies
    zombies.forEach(z => z.update());

    // Bullet-zombie collisions
    for (let bi = bullets.length - 1; bi >= 0; bi--) {
        for (let zi = zombies.length - 1; zi >= 0; zi--) {
            const b = bullets[bi];
            const z = zombies[zi];
            const dx = b.x - z.x;
            const dy = b.y - z.y;
            if (Math.sqrt(dx*dx + dy*dy) < z.size / 2 + 3) {
                z.health--;
                bullets.splice(bi, 1);
                if (z.health <= 0) {
                    score += 10 * wave;
                    zombieDieSound.currentTime = 0;
                    zombieDieSound.play().catch(() => {});
                    for (let i = 0; i < 10; i++) particles.push(new Particle(z.x, z.y));
                    zombies.splice(zi, 1);
                }
                break;
            }
        }
    }

    // Zombie-player collisions
    zombies.forEach((z, zi) => {
        const dx = player.x - z.x;
        const dy = player.y - z.y;
        if (Math.sqrt(dx*dx + dy*dy) < player.size + z.size) {
            health -= 1;
            hurtSound.currentTime = 0;
            hurtSound.play().catch(() => {});
            zombies.splice(zi, 1);
            if (health <= 0) {
                gameOver = true;
                backgroundMusic.pause();
            }
        }
    });

    // Wave progression
    if (zombies.length === 0) {
        wave++;
        spawnZombies(5 + wave * 2);
    }

    // Update particles
    particles = particles.filter(p => {
        p.update();
        return p.life > 0;
    });

    // UI update
    document.getElementById('score').textContent = score;
    document.getElementById('health').textContent = health;
    document.getElementById('wave').textContent = wave;
}

// Render
function draw() {
    // Foggy background
    const gradient = ctx.createRadialGradient(canvas.width/2, canvas.height/2, 0, canvas.width/2, canvas.height/2, Math.max(canvas.width, canvas.height));
    gradient.addColorStop(0, 'rgba(20, 20, 40, 0.3)');
    gradient.addColorStop(0.5, 'rgba(10, 10, 20, 0.6)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 1)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Ground
    ctx.fillStyle = 'rgba(40, 20, 10, 0.4)';
    for (let i = 0; i < 100; i++) {
        const x = (i * 37) % canvas.width;
        const y = canvas.height - 100 + Math.sin(i * 0.5) * 20;
        ctx.fillRect(x, y, 20, 20);
    }

    // Particles
    particles.forEach(p => p.draw());

    // Zombies
    zombies.forEach(z => z.draw());

    // Bullets
    bullets.forEach(b => b.draw());

    // Player
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.angle);
    ctx.fillStyle = '#444';
    ctx.fillRect(-player.size/2, -player.size/2, player.size, player.size);
    ctx.fillStyle = '#222';
    ctx.fillRect(player.size/2 - 2, -4, 25, 8);
    ctx.restore();

    // Game over
    if (gameOver) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#f00';
        ctx.font = 'bold 48px Courier New';
        ctx.textAlign = 'center';
        ctx.fillText('GAME OVER', canvas.width/2, canvas.height/2);
        ctx.font = 'bold 24px Courier New';
        ctx.fillText(`Final Score: ${score}`, canvas.width/2, canvas.height/2 + 60);
        ctx.fillText('Refresh to play again', canvas.width/2, canvas.height/2 + 100);
    }

    // Moonlight
    const moonGradient = ctx.createRadialGradient(100, 100, 0, 100, 100, 150);
    moonGradient.addColorStop(0, 'rgba(255, 255, 200, 0.2)');
    moonGradient.addColorStop(1, 'rgba(255, 200, 100, 0)');
    ctx.fillStyle = moonGradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
}

// Game loop
function gameLoop() {
    update();
    draw();
    requestAnimationFrame(gameLoop);
}

// Initialize
backgroundMusic.volume = 0.3;
backgroundMusic.play().catch(() => {});
spawnZombies(5);
gameLoop();