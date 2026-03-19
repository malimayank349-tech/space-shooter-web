(() => {
  const WIDTH = 900;
  const HEIGHT = 1000;
  const FPS = 60;

  const BG = { r: 8, g: 10, b: 24 };
  const WHITE = "#f5f5f5";
  const RED = "#ff5050";
  const GREEN = "#5adc78";
  const YELLOW = "#ffd75a";
  const CYAN = "#5adcff";
  const ORANGE = "#ffa046";
  const PURPLE = "#b478ff";
  const PINK = "#ff78c8";
  const DARK_BLUE = "#141e3c";

  const PLAYER_SPEED = 8;
  const BULLET_SPEED = 13;
  const ENEMY_BULLET_SPEED = 7;

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");

  let lastTime = 0;
  let accumulator = 0;
  const frameDuration = 1000 / FPS;

  const keys = new Set();

  window.addEventListener("keydown", (e) => {
    keys.add(e.code);
    if (["ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    if (e.code === "Escape") {
      e.preventDefault();
    }
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function circleHit(ax, ay, ar, bx, by, br) {
    const dx = ax - bx;
    const dy = ay - by;
    return dx * dx + dy * dy <= (ar + br) * (ar + br);
  }

  // ------------------------------------------------------------
  // Drawing helpers
  // ------------------------------------------------------------

  function drawText(text, x, y, size, color = WHITE, align = "center") {
    ctx.fillStyle = color;
    ctx.font = `bold ${size}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillText(text, x, y);
  }

  function drawPlayerShip(x, y) {
    ctx.save();

    // main body
    ctx.beginPath();
    ctx.moveTo(x, y - 28);
    ctx.lineTo(x - 18, y + 20);
    ctx.lineTo(x, y + 8);
    ctx.lineTo(x + 18, y + 20);
    ctx.closePath();
    ctx.fillStyle = CYAN;
    ctx.fill();

    // inner body
    ctx.beginPath();
    ctx.moveTo(x, y - 22);
    ctx.lineTo(x - 10, y + 10);
    ctx.lineTo(x, y + 3);
    ctx.lineTo(x + 10, y + 10);
    ctx.closePath();
    ctx.fillStyle = WHITE;
    ctx.fill();

    // wings
    ctx.beginPath();
    ctx.moveTo(x - 18, y + 16);
    ctx.lineTo(x - 34, y + 28);
    ctx.lineTo(x - 10, y + 24);
    ctx.closePath();
    ctx.fillStyle = PURPLE;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(x + 18, y + 16);
    ctx.lineTo(x + 34, y + 28);
    ctx.lineTo(x + 10, y + 24);
    ctx.closePath();
    ctx.fillStyle = PURPLE;
    ctx.fill();

    // cockpit
    ctx.beginPath();
    ctx.arc(x, y - 2, 6, 0, Math.PI * 2);
    ctx.fillStyle = "#64f0ff";
    ctx.fill();

    // engine glow
    ctx.beginPath();
    ctx.arc(x - 8, y + 24, 5, 0, Math.PI * 2);
    ctx.fillStyle = ORANGE;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + 8, y + 24, 5, 0, Math.PI * 2);
    ctx.fillStyle = ORANGE;
    ctx.fill();

    ctx.restore();
  }

  function drawEnemyShip(x, y, tier = 1) {
    const bodyColor = tier === 1 ? RED : tier === 2 ? ORANGE : PINK;

    ctx.save();

    // body
    ctx.beginPath();
    ctx.moveTo(x, y - 20);
    ctx.lineTo(x - 18, y);
    ctx.lineTo(x - 12, y + 18);
    ctx.lineTo(x, y + 10);
    ctx.lineTo(x + 12, y + 18);
    ctx.lineTo(x + 18, y);
    ctx.closePath();
    ctx.fillStyle = bodyColor;
    ctx.fill();

    // outline
    ctx.beginPath();
    ctx.moveTo(x, y - 14);
    ctx.lineTo(x - 10, y);
    ctx.lineTo(x - 6, y + 10);
    ctx.lineTo(x, y + 5);
    ctx.lineTo(x + 6, y + 10);
    ctx.lineTo(x + 10, y);
    ctx.closePath();
    ctx.lineWidth = 2;
    ctx.strokeStyle = WHITE;
    ctx.stroke();

    // core
    ctx.beginPath();
    ctx.arc(x, y + 2, 4, 0, Math.PI * 2);
    ctx.fillStyle = YELLOW;
    ctx.fill();

    // window
    ctx.beginPath();
    ctx.roundRect(x - 4, y + 10, 8, 8, 3);
    ctx.fillStyle = DARK_BLUE;
    ctx.fill();

    ctx.restore();
  }

  function drawBullet(x, y, color, upward = true) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = WHITE;
    ctx.lineWidth = 1.2;

    if (upward) {
      const h = 18;
      ctx.beginPath();
      ctx.roundRect(x - 3, y - 10, 6, h, 3);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y - 2, 4, 0, Math.PI * 2);
      ctx.fillStyle = WHITE;
      ctx.fill();
    } else {
      const h = 18;
      ctx.beginPath();
      ctx.roundRect(x - 3, y - 8, 6, h, 3);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y + 6, 4, 0, Math.PI * 2);
      ctx.fillStyle = WHITE;
      ctx.fill();
    }
    ctx.restore();
  }

  function drawExplosion(x, y, radius, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;

    const gradients = [
      { r: radius, c: ORANGE },
      { r: (radius * 3) / 4, c: YELLOW },
      { r: radius / 2, c: WHITE },
    ];

    gradients.forEach(({ r, c }) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = c;
      ctx.fill();
    });

    ctx.restore();
  }

  // ------------------------------------------------------------
  // Game objects
  // ------------------------------------------------------------

  class Star {
    constructor() {
      this.reset();
    }
    reset() {
      this.x = Math.random() * WIDTH;
      this.y = Math.random() * HEIGHT;
      this.speed = 1 + Math.random() * 3;
      this.size = 1 + Math.floor(Math.random() * 3);
      const colors = [
        "rgb(100,120,255)",
        "rgb(180,180,255)",
        "rgb(255,255,255)",
        "rgb(120,255,220)",
      ];
      this.color = colors[Math.floor(Math.random() * colors.length)];
    }
    update() {
      this.y += this.speed;
      if (this.y > HEIGHT) {
        this.x = Math.random() * WIDTH;
        this.y = -5;
        this.speed = 1 + Math.random() * 3;
        this.size = 1 + Math.floor(Math.random() * 3);
      }
    }
    draw() {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fillStyle = this.color;
      ctx.fill();
    }
  }

  class Player {
    constructor() {
      this.w = 40;
      this.h = 40;
      this.x = WIDTH / 2;
      this.y = HEIGHT - 80;
      this.speed = PLAYER_SPEED;
      this.cooldown = 0;
      this.lives = 3;
      this.invincibleTimer = 0;
    }
    update() {
      if (keys.has("ArrowLeft") || keys.has("KeyA")) this.x -= this.speed;
      if (keys.has("ArrowRight") || keys.has("KeyD")) this.x += this.speed;
      this.x = clamp(this.x, 40, WIDTH - 40);
      if (this.cooldown > 0) this.cooldown -= 1;
      if (this.invincibleTimer > 0) this.invincibleTimer -= 1;
    }
    canShoot() {
      return this.cooldown <= 0;
    }
    shoot() {
      this.cooldown = 12;
      return new Bullet(this.x, this.y - 28, -BULLET_SPEED, true, "player");
    }
    draw() {
      if (this.invincibleTimer > 0 && Math.floor(this.invincibleTimer / 6) % 2 === 0) return;
      drawPlayerShip(this.x, this.y);
    }
  }

  class Bullet {
    constructor(x, y, vy, upward, owner) {
      this.x = x;
      this.y = y;
      this.vy = vy;
      this.radius = 6;
      this.upward = upward;
      this.owner = owner;
    }
    update() {
      this.y += this.vy;
    }
    offscreen() {
      return this.y < -20 || this.y > HEIGHT + 20;
    }
    draw() {
      drawBullet(this.x, this.y, this.owner === "player" ? YELLOW : RED, this.upward);
    }
  }

  class Enemy {
    constructor(x, y, tier = 1) {
      this.x = x;
      this.y = y;
      this.tier = tier;
      this.speed = (1.5 + Math.random() * 2) + tier * 0.3;
      this.direction = (Math.random() < 0.5 ? -1 : 1) * (0.3 + Math.random() * 0.9);
      this.size = 22 + tier * 2;
      this.shootTimer = Math.floor(90 + Math.random() * 110);
    }
    update(frameCount) {
      this.y += this.speed;
      this.x += this.direction * Math.sin(frameCount / 25 + this.y / 55);
      this.x = clamp(this.x, 28, WIDTH - 28);
      this.shootTimer -= 1;
    }
    shouldShoot() {
      return this.shootTimer <= 0;
    }
    resetShootTimer() {
      this.shootTimer = Math.floor(80 + Math.random() * 100);
    }
    offscreen() {
      return this.y > HEIGHT + 40;
    }
    draw() {
      drawEnemyShip(this.x, this.y, this.tier);
    }
    hitRadius() {
      return 22 + this.tier * 4;
    }
  }

  class Explosion {
    constructor(x, y, maxRadius = 40) {
      this.x = x;
      this.y = y;
      this.radius = 8;
      this.maxRadius = maxRadius;
      this.life = 18;
    }
    update() {
      this.radius += 4;
      this.life -= 1;
    }
    done() {
      return this.life <= 0;
    }
    draw() {
      const alpha = Math.max(0.15, (this.life * 14) / 255);
      drawExplosion(this.x, this.y, this.radius, alpha);
    }
  }

  // ------------------------------------------------------------
  // Game state
  // ------------------------------------------------------------

  let stars = [];
  let player;
  let bullets = [];
  let enemyBullets = [];
  let enemies = [];
  let explosions = [];

  let score = 0;
  let wave = 1;
  let frameCount = 0;
  let paused = false;
  let gameOver = false;

  let enemySpawnTimer = 0;
  let enemySpawnInterval = 55;

  function spawnEnemy(currentScore) {
    let tier = 1;
    if (currentScore > 500) tier = 3;
    else if (currentScore > 200) tier = 2;
    const x = 40 + Math.random() * (WIDTH - 80);
    const y = -30 - Math.random() * 90;
    return new Enemy(x, y, tier);
  }

  function resetGame() {
    stars = Array.from({ length: 120 }, () => new Star());
    player = new Player();
    bullets = [];
    enemyBullets = [];
    enemies = [];
    explosions = [];
    score = 0;
    wave = 1;
    frameCount = 0;
    paused = false;
    gameOver = false;
    enemySpawnTimer = 0;
    enemySpawnInterval = 55;
    for (let i = 0; i < 4; i++) {
      enemies.push(spawnEnemy(score));
    }
  }

  resetGame();

  // Keyboard-driven actions that aren't per-frame movement (pause, restart)
  window.addEventListener("keydown", (e) => {
    if (e.code === "KeyP" && !gameOver) {
      paused = !paused;
    } else if (e.code === "Enter" && gameOver) {
      resetGame();
    } else if (e.code === "Space" && !paused && !gameOver) {
      if (player.canShoot()) {
        bullets.push(player.shoot());
      }
    }
  });

  function updateLogic() {
    frameCount += 1;

    if (!paused && !gameOver) {
      player.update();

      // holding space shooting
      if (keys.has("Space") && player.canShoot()) {
        bullets.push(player.shoot());
      }

      wave = 1 + Math.floor(score / 200);

      stars.forEach((s) => s.update());

      // spawn enemies
      enemySpawnTimer += 1;
      enemySpawnInterval = Math.max(18, 58 - wave * 3);
      if (enemySpawnTimer >= enemySpawnInterval) {
        enemySpawnTimer = 0;
        enemies.push(spawnEnemy(score));
        if (score > 300 && Math.random() < 0.25) {
          enemies.push(spawnEnemy(score));
        }
      }

      // bullets
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.update();
        if (b.offscreen()) bullets.splice(i, 1);
      }
      for (let i = enemyBullets.length - 1; i >= 0; i--) {
        const b = enemyBullets[i];
        b.update();
        if (b.offscreen()) enemyBullets.splice(i, 1);
      }

      // enemies
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        e.update(frameCount);
        if (e.shouldShoot() && Math.random() < 0.45) {
          enemyBullets.push(
            new Bullet(e.x, e.y + 18, ENEMY_BULLET_SPEED + wave * 0.2, false, "enemy")
          );
          e.resetShootTimer();
        }
        if (e.offscreen()) {
          enemies.splice(i, 1);
          player.lives -= 1;
          explosions.push(new Explosion(WIDTH / 2, HEIGHT - 90, 30));
          if (player.lives <= 0) {
            gameOver = true;
          }
        }
      }

      // bullet-enemy collisions
      for (let bi = bullets.length - 1; bi >= 0; bi--) {
        const b = bullets[bi];
        let hit = false;
        for (let ei = enemies.length - 1; ei >= 0; ei--) {
          const e = enemies[ei];
          if (circleHit(b.x, b.y, b.radius, e.x, e.y, e.hitRadius())) {
            enemies.splice(ei, 1);
            bullets.splice(bi, 1);
            score += 10 * e.tier;
            explosions.push(new Explosion(e.x, e.y, 26 + e.tier * 4));
            hit = true;
            break;
          }
        }
        if (hit) continue;
      }

      // enemy / bullet vs player
      if (player.invincibleTimer === 0) {
        for (let ei = enemies.length - 1; ei >= 0; ei--) {
          const e = enemies[ei];
          if (circleHit(player.x, player.y, 18, e.x, e.y, e.hitRadius())) {
            enemies.splice(ei, 1);
            player.lives -= 1;
            player.invincibleTimer = 90;
            explosions.push(new Explosion(player.x, player.y, 38));
            if (player.lives <= 0) {
              gameOver = true;
            }
            break;
          }
        }

        for (let bi = enemyBullets.length - 1; bi >= 0; bi--) {
          const b = enemyBullets[bi];
          if (circleHit(player.x, player.y, 18, b.x, b.y, b.radius)) {
            enemyBullets.splice(bi, 1);
            player.lives -= 1;
            player.invincibleTimer = 90;
            explosions.push(new Explosion(player.x, player.y, 34));
            if (player.lives <= 0) {
              gameOver = true;
            }
            break;
          }
        }
      }

      // explosions
      for (let i = explosions.length - 1; i >= 0; i--) {
        const ex = explosions[i];
        ex.update();
        if (ex.done()) explosions.splice(i, 1);
      }
    }
  }

  function drawBackground() {
    ctx.fillStyle = `rgb(${BG.r},${BG.g},${BG.b})`;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // nebula glows
    const glows = [
      { cx: 140, cy: 180, rad: 160, col: "rgba(20,30,70,0.2)" },
      { cx: 720, cy: 260, rad: 200, col: "rgba(35,20,60,0.22)" },
      { cx: 420, cy: 760, rad: 240, col: "rgba(20,50,60,0.22)" },
    ];
    glows.forEach(({ cx, cy, rad, col }) => {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      g.addColorStop(0, col);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    });

    stars.forEach((s) => s.draw());

    // subtle moving grid lines
    const offset = frameCount % 60;
    ctx.strokeStyle = "rgb(18,24,40)";
    ctx.lineWidth = 1;
    for (let y = offset - 60; y < HEIGHT; y += 60) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WIDTH, y);
      ctx.stroke();
    }
  }

  function drawHud() {
    ctx.save();

    drawText(`Score: ${score}`, 16, 24, 24, WHITE, "left");
    drawText(`Lives: ${Math.max(0, player.lives)}`, 16, 56, 24, WHITE, "left");
    drawText(`Wave: ${wave}`, WIDTH - 16, 24, 24, WHITE, "right");

    // lives pips
    for (let i = 0; i < player.lives; i++) {
      ctx.beginPath();
      ctx.arc(24 + i * 22, 92, 8, 0, Math.PI * 2);
      ctx.fillStyle = GREEN;
      ctx.fill();
    }

    if (paused) {
      drawText("PAUSED", WIDTH / 2, HEIGHT / 2, 48, YELLOW, "center");
    }
    if (gameOver) {
      drawText("GAME OVER", WIDTH / 2, HEIGHT / 2 - 35, 48, RED, "center");
      drawText("Press ENTER to restart", WIDTH / 2, HEIGHT / 2 + 20, 26, WHITE, "center");
    }

    if (!gameOver && !paused) {
      drawText(
        "Move: A/D or ←/→   Shoot: Space   Pause: P",
        WIDTH / 2,
        HEIGHT - 24,
        20,
        WHITE,
        "center"
      );
    }

    if (gameOver) {
      drawText("Press ENTER to restart", WIDTH / 2, HEIGHT / 2 + 68, 24, WHITE, "center");
    }

    ctx.restore();
  }

  function render() {
    drawBackground();

    bullets.forEach((b) => b.draw());
    enemyBullets.forEach((b) => b.draw());
    enemies.forEach((e) => e.draw());
    explosions.forEach((e) => e.draw());
    player.draw();

    drawHud();
  }

  function gameLoop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const delta = timestamp - lastTime;
    lastTime = timestamp;
    accumulator += delta;

    while (accumulator >= frameDuration) {
      updateLogic();
      accumulator -= frameDuration;
    }

    render();
    requestAnimationFrame(gameLoop);
  }

  requestAnimationFrame(gameLoop);
})();

