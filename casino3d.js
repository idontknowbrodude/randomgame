(() => {
  "use strict";

  const rows = [
    "#################",
    "#...............#",
    "#...............#",
    "#...#.....#.....#",
    "#...#.....#.....#",
    "#...#.....#.....#",
    "#...............#",
    "#...............#",
    "#...#.....#.....#",
    "#...#.....#.....#",
    "#...#.....#.....#",
    "#...............#",
    "#################",
  ];
  const stations = [
    { title: "THE LUCKY PENNY FLOOR", icon: "✳", x: 8.5, y: 7.1, page: "floor", target: ".slot-panel" },
    { title: "GAMBLEHOUSE", icon: "G", x: 8.5, y: 2, page: "floor", target: ".shop-panel" },
    { title: "WAREHOUSE", icon: "▤", x: 2.5, y: 2, page: "warehouse", target: "#warehouse-page" },
    { title: "MINIGAMES", icon: "♟", x: 14.5, y: 2, page: "minigames", target: "#minigames-page" },
    { title: "BLACKJACK & POKER", icon: "♠", x: 2.5, y: 10, page: "floor", target: ".games-section" },
    { title: "EUROPEAN ROULETTE", icon: "◉", x: 14.5, y: 10, page: "floor", target: ".roulette-panel" },
    { title: "MARKET COMPUTER", icon: "$", x: 8.5, y: 11, page: "floor", target: "#market-panel" },
  ];
  const world = document.getElementById("world3d");
  const canvas = document.getElementById("world3d-canvas");
  const context = canvas.getContext("2d");
  const mapCanvas = document.getElementById("world3d-minimap");
  const mapContext = mapCanvas.getContext("2d");
  const prompt = document.getElementById("world3d-prompt");
  const promptTitle = document.getElementById("world3d-prompt-title");
  const root = document.getElementById("game-app");
  const held = new Set();
  const uiFont = getComputedStyle(document.body).fontFamily;
  const player = { x: 8.5, y: 8.7, angle: -Math.PI / 2 };
  let active = false;
  let nearestStation = null;
  let lastFrame = 0;
  let lastCashUpdate = 0;
  let width = 0;
  let height = 0;
  let pixelRatio = 1;
  const fov = Math.PI / 3;
  const pressed = (code) => held.has(code);
  const isWall = (x, y) => rows[Math.floor(y)]?.[Math.floor(x)] !== ".";

  function resize() {
    pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    width = Math.max(1, Math.floor(window.innerWidth * pixelRatio));
    height = Math.max(1, Math.floor(window.innerHeight * pixelRatio));
    canvas.width = width;
    canvas.height = height;
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
  }

  function enterWorld() {
    active = true;
    document.body.classList.add("world3d-active");
    world.classList.remove("hidden");
    player.x = 8.5;
    player.y = 8.7;
    player.angle = -Math.PI / 2;
    lastFrame = performance.now();
    resize();
    canvas.focus();
    window.requestAnimationFrame(draw);
  }

  function exitWorld() {
    active = false;
    document.exitPointerLock?.();
    root.classList.remove("world3d-ui-open");
    document.body.classList.remove("world3d-active");
    world.classList.add("hidden");
    held.clear();
  }

  function closeStation() {
    root.classList.remove("world3d-ui-open");
    world.focus();
  }

  function openStation() {
    if (!active || root.classList.contains("world3d-ui-open") || !nearestStation) return;
    const station = nearestStation;
    document.querySelector(`[data-action="show-${station.page}"]`)?.click();
    root.classList.add("world3d-ui-open");
    window.setTimeout(() => {
      const target = station.target === "#market-panel" && document.querySelector("#market-panel").classList.contains("hidden")
        ? "#locked-market"
        : station.target;
      document.querySelector(target)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 40);
    document.exitPointerLock?.();
  }

  function movePlayer(delta) {
    const forward = Number(pressed("KeyW") || pressed("ArrowUp") || pressed("forward")) - Number(pressed("KeyS") || pressed("ArrowDown") || pressed("back"));
    const strafe = Number(pressed("KeyD")) - Number(pressed("KeyA"));
    const turn = Number(pressed("ArrowRight") || pressed("right")) - Number(pressed("ArrowLeft") || pressed("left"));
    player.angle += turn * delta * 1.8;
    if (!forward && !strafe) return;
    const speed = (pressed("ShiftLeft") || pressed("ShiftRight") ? 3.8 : 2.5) * delta;
    const dx = (Math.cos(player.angle) * forward - Math.sin(player.angle) * strafe) * speed;
    const dy = (Math.sin(player.angle) * forward + Math.cos(player.angle) * strafe) * speed;
    const radius = 0.19;
    if (!isWall(player.x + dx + Math.sign(dx) * radius, player.y)) player.x += dx;
    if (!isWall(player.x, player.y + dy + Math.sign(dy) * radius)) player.y += dy;
  }

  function drawFloorAndCeiling() {
    const horizon = height * 0.49;
    const sky = context.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, "#11151c");
    sky.addColorStop(1, "#37241d");
    context.fillStyle = sky;
    context.fillRect(0, 0, width, horizon);
    const floor = context.createLinearGradient(0, horizon, 0, height);
    floor.addColorStop(0, "#34251c");
    floor.addColorStop(0.55, "#171411");
    floor.addColorStop(1, "#090a0a");
    context.fillStyle = floor;
    context.fillRect(0, horizon, width, height - horizon);

    context.save();
    context.strokeStyle = "#d9a64a1c";
    context.lineWidth = Math.max(1, pixelRatio);
    for (let distance = 1; distance < 13; distance += 1) {
      const y = horizon + height * 0.5 / distance;
      if (y < height) {
        context.globalAlpha = Math.max(0.04, 0.25 - distance * 0.015);
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(width, y);
        context.stroke();
      }
    }
    context.globalAlpha = 0.12;
    for (let index = -12; index <= 12; index += 1) {
      context.beginPath();
      context.moveTo(width / 2, horizon);
      context.lineTo(width / 2 + index * width / 13, height);
      context.stroke();
    }
    context.restore();
  }

  function castWalls() {
    const horizon = height * 0.49;
    const directionX = Math.cos(player.angle);
    const directionY = Math.sin(player.angle);
    const planeScale = Math.tan(fov / 2);
    const planeX = -directionY * planeScale;
    const planeY = directionX * planeScale;
    const stride = Math.max(1, Math.floor(width / 640));
    const depth = new Float32Array(Math.ceil(width / stride));
    let column = 0;

    for (let screenX = 0; screenX < width; screenX += stride) {
      const cameraX = 2 * screenX / width - 1;
      const rayX = directionX + planeX * cameraX;
      const rayY = directionY + planeY * cameraX;
      let mapX = Math.floor(player.x);
      let mapY = Math.floor(player.y);
      const deltaX = Math.abs(1 / (rayX || 1e-8));
      const deltaY = Math.abs(1 / (rayY || 1e-8));
      const stepX = rayX < 0 ? -1 : 1;
      const stepY = rayY < 0 ? -1 : 1;
      let sideX = (rayX < 0 ? player.x - mapX : mapX + 1 - player.x) * deltaX;
      let sideY = (rayY < 0 ? player.y - mapY : mapY + 1 - player.y) * deltaY;
      let side = 0;
      for (let steps = 0; steps < 40; steps += 1) {
        if (sideX < sideY) {
          sideX += deltaX;
          mapX += stepX;
          side = 0;
        } else {
          sideY += deltaY;
          mapY += stepY;
          side = 1;
        }
        if (isWall(mapX + 0.01, mapY + 0.01)) break;
      }
      const distance = Math.max(0.12, side === 0 ? sideX - deltaX : sideY - deltaY);
      depth[column] = distance;
      const wallHeight = Math.min(height * 2, height / distance);
      const top = Math.max(0, horizon - wallHeight / 2);
      const bottom = Math.min(height, horizon + wallHeight / 2);
      const wallX = side === 0 ? player.y + distance * rayY : player.x + distance * rayX;
      const seam = Math.floor((wallX - Math.floor(wallX)) * 8) % 2;
      const shade = Math.max(0.23, 1 - distance * 0.075) * (side ? 0.72 : 1) * (seam ? 0.83 : 1);
      const red = Math.floor(115 * shade);
      const green = Math.floor(72 * shade);
      const blue = Math.floor(43 * shade);
      context.fillStyle = `rgb(${red},${green},${blue})`;
      context.fillRect(screenX, top, stride + 1, bottom - top);
      context.fillStyle = `rgba(255,215,143,${0.12 * shade})`;
      context.fillRect(screenX, top, stride + 1, Math.max(1, height * 0.002));
      context.fillStyle = `rgba(7,8,10,${Math.min(0.75, distance * 0.045)})`;
      context.fillRect(screenX, top, stride + 1, bottom - top);
      if (seam === 0 && distance < 7) {
        context.fillStyle = `rgba(255,211,137,${(1 - distance / 7) * 0.08})`;
        context.fillRect(screenX, top, stride + 1, bottom - top);
      }
      column += 1;
    }
    return { depth, stride, directionX, directionY, planeX, planeY, horizon };
  }

  function drawStations(view) {
    const ordered = stations.map((station) => ({
      ...station,
      distance: Math.hypot(station.x - player.x, station.y - player.y),
    })).sort((a, b) => b.distance - a.distance);
    for (const station of ordered) {
      const relativeX = station.x - player.x;
      const relativeY = station.y - player.y;
      const determinant = view.planeX * view.directionY - view.directionX * view.planeY;
      const inverse = 1 / determinant;
      const transformX = inverse * (view.directionY * relativeX - view.directionX * relativeY);
      const transformY = inverse * (-view.planeY * relativeX + view.planeX * relativeY);
      if (transformY <= 0.2) continue;
      const centerX = width * (0.5 + transformX / transformY * 0.5);
      const signHeight = Math.min(height * 0.65, height * 0.62 / transformY);
      const signWidth = signHeight * 1.46;
      const top = view.horizon - signHeight * 0.2;
      const left = centerX - signWidth / 2;
      const firstColumn = Math.max(0, Math.floor(left / view.stride));
      const lastColumn = Math.min(view.depth.length - 1, Math.floor((left + signWidth) / view.stride));
      let visible = false;
      context.save();
      context.beginPath();
      for (let index = firstColumn; index <= lastColumn; index += 1) {
        if (view.depth[index] > transformY) {
          visible = true;
          context.rect(index * view.stride, 0, view.stride + 1, height);
        }
      }
      if (!visible || left > width || left + signWidth < 0) {
        context.restore();
        continue;
      }
      context.clip();
      context.globalAlpha = Math.min(1, Math.max(0.25, 1 - transformY * 0.045));
      context.shadowColor = "#eeb95b";
      context.shadowBlur = Math.min(38, 18 / transformY) * pixelRatio;
      context.fillStyle = "#211716";
      context.fillRect(left, top, signWidth, signHeight * 0.66);
      context.shadowBlur = 0;
      context.strokeStyle = "#d09b4e";
      context.lineWidth = Math.max(1, pixelRatio * 2 / transformY);
      context.strokeRect(left, top, signWidth, signHeight * 0.66);
      context.fillStyle = "#4a251d";
      context.fillRect(left + signWidth * 0.04, top + signHeight * 0.04, signWidth * 0.92, signHeight * 0.58);
      context.fillStyle = "#ffe09a";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.font = `${Math.max(14, signHeight * 0.31)}px ${uiFont}`;
      context.fillText(station.icon, centerX, top + signHeight * 0.25);
      context.fillStyle = "#fff0d6";
      context.font = `600 ${Math.max(7, signHeight * 0.07)}px ${uiFont}`;
      context.fillText(station.title, centerX, top + signHeight * 0.52, signWidth * 0.88);
      context.fillStyle = "#dcae64";
      context.fillRect(centerX - signWidth * 0.025, top + signHeight * 0.66, signWidth * 0.05, signHeight * 0.34);
      context.restore();
    }
  }

  function drawMiniMap() {
    const size = mapCanvas.width;
    const cell = size / rows[0].length;
    const verticalOffset = (mapCanvas.height - rows.length * cell) / 2;
    mapContext.clearRect(0, 0, size, size);
    mapContext.fillStyle = "#100e0de8";
    mapContext.fillRect(0, 0, size, size);
    rows.forEach((row, y) => Array.from(row).forEach((tile, x) => {
      mapContext.fillStyle = tile === "#" ? "#73503a" : "#29231c";
      mapContext.fillRect(x * cell + 1, y * cell + verticalOffset + 1, cell - 2, cell - 2);
    }));
    stations.forEach((station) => {
      mapContext.fillStyle = "#f4c968";
      mapContext.beginPath();
      mapContext.arc(station.x * cell, station.y * cell + verticalOffset, 2.5, 0, Math.PI * 2);
      mapContext.fill();
    });
    mapContext.save();
    mapContext.translate(player.x * cell, player.y * cell + verticalOffset);
    mapContext.rotate(player.angle);
    mapContext.fillStyle = "#fff2ca";
    mapContext.beginPath();
    mapContext.moveTo(7, 0);
    mapContext.lineTo(-5, -4);
    mapContext.lineTo(-5, 4);
    mapContext.closePath();
    mapContext.fill();
    mapContext.restore();
  }

  function updatePrompt() {
    nearestStation = null;
    let nearestDistance = Infinity;
    for (const station of stations) {
      const dx = station.x - player.x;
      const dy = station.y - player.y;
      const distance = Math.hypot(dx, dy);
      let angle = Math.atan2(dy, dx) - player.angle;
      angle = Math.atan2(Math.sin(angle), Math.cos(angle));
      if (distance < 1.75 && Math.abs(angle) < 1.05 && distance < nearestDistance) {
        nearestStation = station;
        nearestDistance = distance;
      }
    }
    prompt.classList.toggle("hidden", !nearestStation || root.classList.contains("world3d-ui-open"));
    if (nearestStation) promptTitle.textContent = nearestStation.title;

    const closeStation = stations.find((station) => Math.hypot(station.x - player.x, station.y - player.y) < 2.8);
    const location = closeStation ? closeStation.title : "THE CASINO";
    document.getElementById("world3d-location-name").textContent = location;
  }

  function draw(now) {
    if (!active) return;
    const delta = Math.min(0.05, (now - lastFrame) / 1000 || 0);
    lastFrame = now;
    if (!root.classList.contains("world3d-ui-open")) movePlayer(delta);
    drawFloorAndCeiling();
    drawStations(castWalls());
    drawMiniMap();
    updatePrompt();
    if (now - lastCashUpdate > 500) {
      document.getElementById("world3d-cash").textContent = document.getElementById("cash-stat").textContent;
      lastCashUpdate = now;
    }
    window.requestAnimationFrame(draw);
  }

  function keyDown(event) {
    if (!active || root.classList.contains("world3d-ui-open")) return;
    if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight", "Space"].includes(event.code)) {
      event.preventDefault();
      held.add(event.code);
    }
    if (!event.repeat && (event.code === "KeyE" || event.code === "Enter")) {
      event.preventDefault();
      openStation();
    }
    if (event.code === "Escape" && document.pointerLockElement === canvas) {
      document.exitPointerLock?.();
    }
  }

  document.addEventListener("keydown", keyDown);
  document.addEventListener("keyup", (event) => held.delete(event.code));
  window.addEventListener("blur", () => held.clear());
  window.addEventListener("resize", resize);
  canvas.addEventListener("click", () => {
    if (active && !root.classList.contains("world3d-ui-open")) canvas.requestPointerLock?.();
  });
  document.addEventListener("mousemove", (event) => {
    if (active && document.pointerLockElement === canvas && !root.classList.contains("world3d-ui-open")) {
      player.angle += event.movementX * 0.0022;
    }
  });
  document.addEventListener("click", (event) => {
    const action = event.target.closest("[data-world-action]")?.dataset.worldAction;
    if (!action) return;
    if (action === "enter") enterWorld();
    else if (action === "exit") exitWorld();
    else if (action === "interact") openStation();
    else if (action === "return") closeStation();
  });
  document.addEventListener("keydown", (event) => {
    if (!active || !root.classList.contains("world3d-ui-open") || event.key !== "Escape") return;
    const adminOpen = !document.getElementById("admin-overlay").classList.contains("hidden");
    const storyOpen = !document.getElementById("story-overlay").classList.contains("hidden");
    if (!adminOpen && !storyOpen) closeStation();
  });
  document.addEventListener("pointerdown", (event) => {
    const button = event.target.closest("[data-world-hold]");
    if (!button || !active) return;
    event.preventDefault();
    held.add(button.dataset.worldHold);
    button.setPointerCapture?.(event.pointerId);
  });
  document.addEventListener("pointerup", (event) => {
    const button = event.target.closest("[data-world-hold]");
    if (button) held.delete(button.dataset.worldHold);
  });
  document.addEventListener("pointercancel", () => {
    held.delete("forward");
    held.delete("back");
    held.delete("left");
    held.delete("right");
  });
})();
