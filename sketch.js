let video;
let handposeModel;
let hands = [];

const perfumePaths = [
  'perfume/Screenshot 2026-05-19 at 11.34.20 AM.png',
  'perfume/Screenshot 2026-05-19 at 11.37.08 AM.png',
  'perfume/Screenshot 2026-05-19 at 11.41.24 AM.png',
  'perfume/Screenshot 2026-05-19 at 11.42.30 AM.png',
  'perfume/Screenshot 2026-05-19 at 11.44.21 AM.png',
  'perfume/Screenshot 2026-05-19 at 11.46.00 AM.png',
  'perfume/Screenshot 2026-05-19 at 11.47.19 AM.png',
  'perfume/Screenshot 2026-05-19 at 11.50.48 AM.png',
  'perfume/Screenshot 2026-05-19 at 11.51.54 AM.png'
];

const shampooPaths = [
  'shampoo/Screenshot 2026-05-19 at 11.16.18 AM.png',
  'shampoo/Screenshot 2026-05-19 at 11.16.55 AM.png',
  'shampoo/Screenshot 2026-05-19 at 11.18.37 AM.png',
  'shampoo/Screenshot 2026-05-19 at 11.19.44 AM.png',
  'shampoo/Screenshot 2026-05-19 at 11.22.17 AM.png',
  'shampoo/Screenshot 2026-05-19 at 11.24.13 AM.png',
  'shampoo/Screenshot 2026-05-19 at 11.24.43 AM.png',
  'shampoo/Screenshot 2026-05-19 at 11.27.27 AM.png',
  'shampoo/Screenshot 2026-05-19 at 11.32.41 AM.png'
];

let assets = {
  perfume: [],
  shampoo: []
};

let availableImages = {
  perfume: [],
  shampoo: []
};

let currentCategory = 'perfume';
let spawnedCards = [];
let cartCount = 0;
let modelReady = false;
let holdFrames = 0;
let swipeCooldown = 0;
let pinchCooldown = 0;
let spawnCooldown = 0;
let activeMessage = 'HAND INPUT WAITING';
let messageUntil = 0;
let previousIndex = null;
let systemLog = [];
let cartDisplayEl;

const holdThreshold = 16;
const spawnInterval = 10;
const swipeThreshold = 42;
const pinchThreshold = 34;
const maxCards = 28;

function preload() {
  assets.perfume = perfumePaths.map(path => loadImage(encodeURI(path)));
  assets.shampoo = shampooPaths.map(path => loadImage(encodeURI(path)));
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(window.devicePixelRatio || 1);

  video = createCapture({
    video: { facingMode: 'user' },
    audio: false
  });
  video.size(640, 480);
  video.elt.setAttribute('playsinline', '');
  video.elt.muted = true;
  video.elt.onloadedmetadata = () => video.elt.play();
  video.hide();

  handposeModel = ml5.handpose(video, () => {
    modelReady = true;
  });
  handposeModel.on('predict', results => {
    hands = results;
  });

  textFont('Arial');
  cartDisplayEl = document.getElementById('cart-display');
  resetAvailableImages('perfume');
  resetAvailableImages('shampoo');
}

function draw() {
  background(5);
  drawVideoLayer();
  drawGrid();
  updateCards();
  drawCards();
  processHand();
  drawCart();
  drawCategoryHeader();
  drawSystemLog();
  drawGlobalStatus();

  if (swipeCooldown > 0) swipeCooldown -= 1;
  if (pinchCooldown > 0) pinchCooldown -= 1;
  if (spawnCooldown > 0) spawnCooldown -= 1;
}

function drawVideoLayer() {
  push();
  translate(width, 0);
  scale(-1, 1);
  image(video, 0, 0, width, height);
  pop();

  fill(0, 132);
  rect(0, 0, width, height);
}

function drawGrid() {
  stroke(255, 255, 255, 16);
  strokeWeight(1);
  for (let x = 0; x < width; x += 90) {
    line(x, 0, x, height);
  }
  for (let y = 0; y < height; y += 90) {
    line(0, y, width, y);
  }
  noStroke();
}

function processHand() {
  const hand = hands[0];
  if (!hand || !hand.landmarks) {
    holdFrames = 0;
    previousIndex = null;
    drawIdlePrompt();
    return;
  }

  const indexTip = mapPoint(hand.landmarks[8]);
  const thumbTip = mapPoint(hand.landmarks[4]);
  const palm = mapPoint(hand.landmarks[0]);

  drawHandCursor(indexTip, thumbTip, palm);
  handleSwipe(indexTip);
  handleHold(indexTip);
  handlePinch(indexTip, thumbTip);
}

function handleHold(indexTip) {
  if (previousIndex) {
    const movement = dist(indexTip.x, indexTip.y, previousIndex.x, previousIndex.y);
    if (movement < 12) {
      holdFrames += 1;
    } else {
      holdFrames = 0;
    }
  }

  previousIndex = { ...indexTip };

  if (holdFrames === holdThreshold) {
    spawnCard(indexTip.x, indexTip.y);
    triggerMessage(currentCategory === 'perfume' ? 'DESIRE CLUSTER INITIATED' : 'MANAGED GROOMING CLUSTER INITIATED');
    addLog(currentCategory === 'perfume' ? 'PREFERENCE LEARNED: LUXURY / DESIRE' : 'PREFERENCE LEARNED: MANAGED GROOMING');
    spawnCooldown = spawnInterval;
  }

  if (holdFrames > holdThreshold && spawnCooldown === 0) {
    spawnCard(indexTip.x, indexTip.y);
    spawnCooldown = spawnInterval;
  }
}

function handleSwipe(indexTip) {
  if (!previousIndex || swipeCooldown > 0) {
    return;
  }

  const dx = indexTip.x - previousIndex.x;
  const dy = indexTip.y - previousIndex.y;
  if (abs(dx) > swipeThreshold && abs(dx) > abs(dy) * 1.4) {
    currentCategory = currentCategory === 'perfume' ? 'shampoo' : 'perfume';
    swipeCooldown = 24;
    holdFrames = 0;
    previousIndex = null;
    triggerMessage(currentCategory === 'perfume' ? 'CATEGORY SHIFT: PERFUME / DESIRE' : 'CATEGORY SHIFT: SHAMPOO / MANAGED GROOMING');
    addLog(currentCategory === 'perfume' ? 'PROFILE REROUTED TO PERFUME SET' : 'PROFILE REROUTED TO SHAMPOO SET');
    spawnCard(indexTip.x, indexTip.y);
    spawnCooldown = spawnInterval;
  }
}

function handlePinch(indexTip, thumbTip) {
  if (pinchCooldown > 0) {
    return;
  }

  const pinchDistance = dist(indexTip.x, indexTip.y, thumbTip.x, thumbTip.y);
  if (pinchDistance < pinchThreshold) {
    const moved = collapseNearbyCardsToCart(indexTip.x, indexTip.y);
    if (moved > 0) {
      cartCount += moved;
      triggerMessage(`CART OPTIMIZED: ${cartCount} ITEMS`);
    } else {
      triggerMessage('NO ITEM IN RANGE / SEARCHING');
    }
    pinchCooldown = 28;
    holdFrames = 0;
  }
}

function spawnCard(x, y) {
  const img = getNextImage(currentCategory);
  if (!img) {
    triggerMessage(currentCategory === 'perfume' ? 'PERFUME INVENTORY EXHAUSTED' : 'SHAMPOO INVENTORY EXHAUSTED');
    return;
  }

  if (spawnedCards.length >= maxCards) {
    spawnedCards.shift();
  }

  const angle = random(TWO_PI);
  const radius = random(18, 110);
  const targetX = constrain(x + cos(angle) * radius, 90, width - 90);
  const targetY = constrain(y + sin(angle) * radius, 90, height - 90);
  const maxImageHeight = random(90, 118);
  const aspectRatio = img.width / img.height;
  let cardH = maxImageHeight;
  let cardW = cardH * aspectRatio;

  if (cardW > 82) {
    cardW = 82;
    cardH = cardW / aspectRatio;
  }

  spawnedCards.push({
    img,
    x,
    y,
    tx: targetX,
    ty: targetY,
    w: cardW,
    h: cardH,
    alpha: 0,
    category: currentCategory,
    life: 255,
    vx: 0,
    vy: 0
  });
}

function updateCards() {
  for (const card of spawnedCards) {
    card.x = lerp(card.x, card.tx, 0.09);
    card.y = lerp(card.y, card.ty, 0.09);
    card.x += card.vx;
    card.y += card.vy;
    card.alpha = min(255, card.alpha + 18);
    card.life = 255;
  }
}

function drawCards() {
  for (const card of spawnedCards) {
    push();
    tint(255, min(card.alpha, card.life));
    imageMode(CENTER);
    image(
      card.img,
      round(card.x),
      round(card.y),
      round(card.w),
      round(card.h)
    );
    noTint();
    pop();
  }
}

function collapseNearbyCardsToCart(x, y) {
  let moved = 0;
  const kept = [];
  for (const card of spawnedCards) {
    if (dist(card.x, card.y, x, y) < 130 && moved < 4) {
      moved += 1;
    } else {
      kept.push(card);
    }
  }
  spawnedCards = kept;
  return moved;
}

function drawHandCursor(indexTip, thumbTip, palm) {
  noFill();
  stroke(255, 255, 255, 170);
  strokeWeight(1.4);
  line(indexTip.x, indexTip.y, palm.x, palm.y);
  line(indexTip.x, indexTip.y, thumbTip.x, thumbTip.y);
  circle(indexTip.x, indexTip.y, 24);
  fill(255, 60, 60);
  noStroke();
  circle(indexTip.x, indexTip.y, 8);

}

function drawCategoryHeader() {
  return;
}

function drawCart() {
  if (cartDisplayEl) {
    cartDisplayEl.textContent = `SHOPPING CART: ${cartCount}`;
  }

  const label = `SHOPPING CART: ${cartCount}`;
  textSize(18);
  const boxW = textWidth(label) + 30;
  const x = width - boxW - 20;
  const y = height - 54;

  fill(0, 205);
  noStroke();
  rect(x, y, boxW, 34);
  fill(255);
  textAlign(LEFT, CENTER);
  textSize(18);
  text(label, x + 14, y + 17);
}

function drawSystemLog() {
  const x = 20;
  const y = height - 180;
  const w = 360;
  const h = 140;
  fill(0, 188);
  rect(x, y, w, h);
  fill(255);
  textAlign(LEFT, TOP);
  textSize(12);
  text('SYSTEM LOG', x + 14, y + 14);
  textSize(10);
  for (let i = 0; i < systemLog.length; i += 1) {
    text(systemLog[i], x + 14, y + 38 + i * 18);
  }
}

function drawGlobalStatus() {
  fill(255, 60, 60);
  noStroke();
  circle(width - 28, 28, 10);
  fill(220);
  textAlign(RIGHT, CENTER);
  textSize(11);
  text('LIVE GESTURE SORTING', width - 42, 28);

  if (location.protocol === 'file:') {
    fill(255);
    textAlign(CENTER, CENTER);
    textSize(14);
    text('WEBCAM MAY BE BLOCKED ON file:// — USE LOCALHOST OR HTTPS', width / 2, height - 20);
  }

  if (!modelReady) {
    fill(255);
    textAlign(CENTER, CENTER);
    textSize(14);
    text('LOADING HAND TRACKING...', width / 2, height - 52);
  }
}

function drawIdlePrompt() {
  return;
}

function triggerMessage(message) {
  activeMessage = message;
  messageUntil = frameCount + 110;
}

function addLog(entry) {
  systemLog.unshift(entry);
  systemLog = systemLog.slice(0, 5);
}

function mapPoint(point) {
  return {
    x: width - (point[0] / video.width) * width,
    y: (point[1] / video.height) * height
  };
}

function randomChoice(items) {
  return items[floor(random(items.length))];
}

function resetAvailableImages(category) {
  availableImages[category] = [...assets[category]];
}

function getNextImage(category) {
  if (!availableImages[category].length) {
    return null;
  }

  return availableImages[category].shift();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}
