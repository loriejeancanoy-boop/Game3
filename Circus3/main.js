class CarnivalRingToss {
    constructor() {
        this.canvas = null;
        this.ctx = null;
        this.gameWidth = 0;
        this.gameHeight = 0;
        this.gameRunning = false;
        this.isMobile = this.detectMobile();
        
        // Game state
        this.score = 0;
        this.round = 1;
        this.ringsLeft = 10;
        this.bestScore = parseInt(localStorage.getItem('carnivalRingTossBest') || '0');
        
        // Game objects
        this.pegs = [];
        this.rings = [];
        this.throwingRing = null;
        this.scoredRings = [];
        this.particles = [];
        
        // Throwing mechanics
        this.isAiming = false;
        this.aimStartX = 0;
        this.aimStartY = 0;
        this.aimCurrentX = 0;
        this.aimCurrentY = 0;
        this.throwPower = 0;
        this.maxPower = 100;
        
        // Physics
        this.gravity = 0.3;
        this.friction = 0.99;
        
        // Animation
        this.animationTime = 0;
        
        this.init();
    }
    
    detectMobile() {
        return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    }
    
    init() {
        if (this.isMobile) {
            document.getElementById('gameplayText').innerHTML = 
                'Touch and drag to aim your ring, then release to throw! Land rings on pegs to score points. ' +
                'Gold pegs = 100 points, Silver pegs = 50 points, Bronze pegs = 25 points. You have 10 rings per round!';
        }
        
        document.getElementById('startButton').addEventListener('click', () => this.startGame());
        document.getElementById('playAgainButton').addEventListener('click', () => this.restartGame());
        document.getElementById('nextRoundButton').addEventListener('click', () => this.nextRound());
        document.getElementById('newGameButton').addEventListener('click', () => this.restartGame());
        
        this.updateBestScore();
    }
    
    startGame() {
        document.getElementById('firstScreen').style.display = 'none';
        document.getElementById('secondScreen').style.display = 'block';
        
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
        
        if (this.isMobile) {
            document.getElementById('mobileControls').style.display = 'block';
            this.setupMobileControls();
        } else {
            this.setupDesktopControls();
        }
        
        this.resetGame();
        this.setupRound();
        this.gameRunning = true;
        this.gameLoop();
    }
    
    setupDesktopControls() {
        this.canvas.addEventListener('mousedown', (e) => this.startAiming(e.clientX, e.clientY));
        this.canvas.addEventListener('mousemove', (e) => this.updateAim(e.clientX, e.clientY));
        this.canvas.addEventListener('mouseup', (e) => this.throwRing());
    }
    
    setupMobileControls() {
        this.canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            this.startAiming(touch.clientX, touch.clientY);
        });
        
        this.canvas.addEventListener('touchmove', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            this.updateAim(touch.clientX, touch.clientY);
        });
        
        this.canvas.addEventListener('touchend', (e) => {
            e.preventDefault();
            this.throwRing();
        });
    }
    
    resizeCanvas() {
        this.gameWidth = window.innerWidth;
        this.gameHeight = window.innerHeight;
        this.canvas.width = this.gameWidth;
        this.canvas.height = this.gameHeight;
    }
    
    resetGame() {
        this.score = 0;
        this.round = 1;
        this.ringsLeft = 10;
        this.rings = [];
        this.throwingRing = null;
        this.scoredRings = [];
        this.particles = [];
        this.animationTime = 0;
        this.isAiming = false;
        this.updateUI();
    }
    
    setupRound() {
        this.ringsLeft = 10;
        this.rings = [];
        this.throwingRing = null;
        this.particles = [];
        this.setupPegs();
        this.updateUI();
    }
    
    setupPegs() {
        this.pegs = [];
        
        const pegArea = {
            x: this.gameWidth * 0.2,
            y: this.gameHeight * 0.3,
            width: this.gameWidth * 0.6,
            height: this.gameHeight * 0.4
        };
        
        const pegCount = Math.min(15 + this.round * 2, 25);
        const attempts = pegCount * 10;
        
        for (let i = 0; i < attempts && this.pegs.length < pegCount; i++) {
            const x = pegArea.x + Math.random() * pegArea.width;
            const y = pegArea.y + Math.random() * pegArea.height;
            
            let tooClose = false;
            for (const peg of this.pegs) {
                const dist = Math.sqrt((x - peg.x) ** 2 + (y - peg.y) ** 2);
                if (dist < 80) {
                    tooClose = true;
                    break;
                }
            }
            
            if (!tooClose) {
                let type = 'bronze';
                const rand = Math.random();
                
                if (rand < 0.1) type = 'gold';
                else if (rand < 0.25) type = 'silver';
                
                this.pegs.push({
                    x: x,
                    y: y,
                    type: type,
                    value: type === 'gold' ? 100 : type === 'silver' ? 50 : 25,
                    radius: 15,
                    height: 40,
                    hasRing: false,
                    wobble: Math.random() * Math.PI * 2
                });
            }
        }
    }
    
    startAiming(x, y) {
        if (!this.gameRunning || this.throwingRing || this.ringsLeft <= 0) return;
        
        this.isAiming = true;
        this.aimStartX = x;
        this.aimStartY = y;
        this.aimCurrentX = x;
        this.aimCurrentY = y;
        this.throwPower = 0;
    }
    
    updateAim(x, y) {
        if (!this.isAiming) return;
        
        this.aimCurrentX = x;
        this.aimCurrentY = y;
        
        const dx = this.aimCurrentX - this.aimStartX;
        const dy = this.aimCurrentY - this.aimStartY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        this.throwPower = Math.min(distance / 3, this.maxPower);
        
        document.getElementById('powerFill').style.width = (this.throwPower / this.maxPower * 100) + '%';
    }
    
    throwRing() {
        if (!this.isAiming || this.throwPower < 5) {
            this.isAiming = false;
            document.getElementById('powerFill').style.width = '0%';
            return;
        }
        
        const dx = this.aimCurrentX - this.aimStartX;
        const dy = this.aimCurrentY - this.aimStartY;
        const angle = Math.atan2(dy, dx);
        
        const velocity = this.throwPower * 0.3;
        
        this.throwingRing = {
            x: this.aimStartX,
            y: this.aimStartY,
            vx: Math.cos(angle) * velocity,
            vy: Math.sin(angle) * velocity,
            rotation: 0,
            rotationSpeed: 0.2,
            radius: 25,
            landed: false,
            landedOn: null
        };
        
        this.ringsLeft--;
        this.isAiming = false;
        document.getElementById('powerFill').style.width = '0%';
        this.updateUI();
        
        this.createThrowEffect();
    }
    
    createThrowEffect() {
        for (let i = 0; i < 8; i++) {
            this.particles.push({
                x: this.throwingRing.x,
                y: this.throwingRing.y,
                vx: (Math.random() - 0.5) * 4,
                vy: (Math.random() - 0.5) * 4,
                life: 20,
                maxLife: 20,
                color: '#ffd93d',
                size: 3
            });
        }
    }
    
    updateGame() {
        this.animationTime += 0.02;
        
        this.pegs.forEach(peg => {
            peg.wobble += 0.05;
        });
        
        if (this.throwingRing && !this.throwingRing.landed) {
            this.throwingRing.x += this.throwingRing.vx;
            this.throwingRing.y += this.throwingRing.vy;
            this.throwingRing.vy += this.gravity;
            this.throwingRing.vx *= this.friction;
            this.throwingRing.rotation += this.throwingRing.rotationSpeed;
            
            if (this.throwingRing.y > this.gameHeight + 100) {
                this.rings.push(this.throwingRing);
                this.throwingRing = null;
                this.checkRoundComplete();
            } else {
                this.checkPegCollision();
            }
        }
        
        this.updateParticles();
    }
    
    checkPegCollision() {
        if (!this.throwingRing || this.throwingRing.landed) return;
        
        for (const peg of this.pegs) {
            if (peg.hasRing) continue;
            
            const dx = this.throwingRing.x - peg.x;
            const dy = this.throwingRing.y - peg.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (distance < this.throwingRing.radius + peg.radius && 
                this.throwingRing.y > peg.y - peg.height/2 && 
                this.throwingRing.y < peg.y + peg.height/2) {
                
                this.throwingRing.landed = true;
                this.throwingRing.landedOn = peg;
                this.throwingRing.x = peg.x;
                this.throwingRing.y = peg.y;
                
                peg.hasRing = true;
                this.score += peg.value;
                this.scoredRings.push(this.throwingRing);
                
                this.createScoreEffect(peg);
                
                setTimeout(() => {
                    this.rings.push(this.throwingRing);
                    this.throwingRing = null;
                    this.checkRoundComplete();
                }, 500);
                
                break;
            }
        }
    }
    
    createScoreEffect(peg) {
        const colors = {
            gold: '#ffd700',
            silver: '#c0c0c0',
            bronze: '#cd7f32'
        };
        
        for (let i = 0; i < 20; i++) {
            this.particles.push({
                x: peg.x,
                y: peg.y,
                vx: (Math.random() - 0.5) * 8,
                vy: (Math.random() - 0.5) * 8 - 2,
                life: 40,
                maxLife: 40,
                color: colors[peg.type],
                size: 4
            });
        }
        
        for (let i = 0; i < 5; i++) {
            this.particles.push({
                x: peg.x,
                y: peg.y - 30,
                vx: (Math.random() - 0.5) * 2,
                vy: -Math.random() * 3 - 1,
                life: 60,
                maxLife: 60,
                color: '#fff',
                size: 6,
                text: '+' + peg.value
            });
        }
    }
    
    checkRoundComplete() {
        if (this.ringsLeft <= 0 && !this.throwingRing) {
            const roundScore = this.score - (this.round - 1) * 1000;
            let bonusText = '';
            
            if (roundScore >= 800) {
                bonusText = 'Perfect Round! Bonus: 500 points!';
                this.score += 500;
            } else if (roundScore >= 600) {
                bonusText = 'Excellent! Bonus: 300 points!';
                this.score += 300;
            } else if (roundScore >= 400) {
                bonusText = 'Great job! Bonus: 100 points!';
                this.score += 100;
            }
            
            document.getElementById('roundScore').textContent = roundScore;
            document.getElementById('totalScore').textContent = this.score;
            document.getElementById('bonusText').textContent = bonusText;
            
            this.updateBestScore();
            
            setTimeout(() => {
                document.getElementById('roundCompletePopup').style.display = 'flex';
            }, 1000);
        }
    }
    
    nextRound() {
        document.getElementById('roundCompletePopup').style.display = 'none';
        this.round++;
        this.setupRound();
    }
    
    updateParticles() {
        this.particles = this.particles.filter(particle => {
            particle.x += particle.vx;
            particle.y += particle.vy;
            particle.life--;
            particle.vx *= 0.95;
            particle.vy += 0.1;
            return particle.life > 0;
        });
    }
    
    updateUI() {
        document.getElementById('score').textContent = this.score;
        document.getElementById('ringsLeft').textContent = this.ringsLeft;
        document.getElementById('round').textContent = this.round;
    }
    
    updateBestScore() {
        if (this.score > this.bestScore) {
            this.bestScore = this.score;
            localStorage.setItem('carnivalRingTossBest', this.bestScore.toString());
        }
        document.getElementById('bestScore').textContent = this.bestScore;
    }
    
    drawBackground() {
        const gradient = this.ctx.createLinearGradient(0, 0, this.gameWidth, this.gameHeight);
        gradient.addColorStop(0, '#87CEEB');
        gradient.addColorStop(0.5, '#98FB98');
        gradient.addColorStop(1, '#F0E68C');
        
        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(0, 0, this.gameWidth, this.gameHeight);
        
        // Carnival stripes
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        for (let i = 0; i < 20; i++) {
            const x = (i * 100 + this.animationTime * 20) % (this.gameWidth + 100);
            this.ctx.fillRect(x, 0, 50, this.gameHeight);
        }
        
        // Ground
        this.ctx.fillStyle = '#8B4513';
        this.ctx.fillRect(0, this.gameHeight * 0.8, this.gameWidth, this.gameHeight * 0.2);
        
        this.ctx.fillStyle = '#228B22';
        this.ctx.fillRect(0, this.gameHeight * 0.75, this.gameWidth, this.gameHeight * 0.05);
    }
    
    drawPegs() {
        this.pegs.forEach(peg => {
            const wobbleOffset = Math.sin(peg.wobble) * 2;
            
            this.ctx.save();
            this.ctx.translate(peg.x + wobbleOffset, peg.y);
            
            // Peg shadow
            this.ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
            this.ctx.fillRect(-peg.radius, peg.height/2, peg.radius * 2, 8);
            
            // Peg body
            const pegColors = {
                gold: ['#FFD700', '#FFA500', '#FF8C00'],
                silver: ['#C0C0C0', '#A0A0A0', '#808080'],
                bronze: ['#CD7F32', '#B8860B', '#8B4513']
            };
            
            const colors = pegColors[peg.type];
            const gradient = this.ctx.createLinearGradient(-peg.radius, 0, peg.radius, 0);
            gradient.addColorStop(0, colors[0]);
            gradient.addColorStop(0.5, colors[1]);
            gradient.addColorStop(1, colors[2]);
            
            this.ctx.fillStyle = gradient;
            this.ctx.fillRect(-peg.radius, -peg.height/2, peg.radius * 2, peg.height);
            
            // Peg top
            this.ctx.fillStyle = colors[0];
            this.ctx.beginPath();
            this.ctx.ellipse(0, -peg.height/2, peg.radius, peg.radius * 0.3, 0, 0, Math.PI * 2);
            this.ctx.fill();
            
            // Peg highlight
            this.ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
            this.ctx.beginPath();
            this.ctx.ellipse(-peg.radius * 0.3, -peg.height/3, peg.radius * 0.3, peg.radius * 0.6, 0, 0, Math.PI * 2);
            this.ctx.fill();
            
            // Point value
            this.ctx.fillStyle = '#fff';
            this.ctx.font = 'bold 12px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.strokeStyle = '#000';
            this.ctx.lineWidth = 2;
            this.ctx.strokeText(peg.value.toString(), 0, 5);
            this.ctx.fillText(peg.value.toString(), 0, 5);
            
            this.ctx.restore();
        });
    }
    
    drawRings() {
        [...this.rings, ...this.scoredRings].forEach(ring => {
            this.drawRing(ring.x, ring.y, ring.rotation, ring.landed);
        });
        
        if (this.throwingRing) {
            this.drawRing(this.throwingRing.x, this.throwingRing.y, this.throwingRing.rotation, false);
            
            // Ring trail
            this.ctx.strokeStyle = 'rgba(255, 107, 107, 0.3)';
            this.ctx.lineWidth = 6;
            this.ctx.beginPath();
            this.ctx.arc(this.throwingRing.x, this.throwingRing.y, this.throwingRing.radius, 0, Math.PI * 2);
            this.ctx.stroke();
        }
    }
    
    drawRing(x, y, rotation, landed) {
        this.ctx.save();
        this.ctx.translate(x, y);
        this.ctx.rotate(rotation);
        
        const innerRadius = 15;
        const outerRadius = 25;
        
        // Ring shadow
        if (!landed) {
            this.ctx.save();
            this.ctx.translate(2, 2);
            this.ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
            this.ctx.beginPath();
            this.ctx.arc(0, 0, outerRadius, 0, Math.PI * 2);
            this.ctx.arc(0, 0, innerRadius, 0, Math.PI * 2, true);
            this.ctx.fill();
            this.ctx.restore();
        }
        
        // Ring body
        const ringGradient = this.ctx.createRadialGradient(0, 0, innerRadius, 0, 0, outerRadius);
        ringGradient.addColorStop(0, '#ff6b6b');
        ringGradient.addColorStop(0.5, '#ff8e8e');
        ringGradient.addColorStop(1, '#ff4444');
        
        this.ctx.fillStyle = ringGradient;
        this.ctx.beginPath();
        this.ctx.arc(0, 0, outerRadius, 0, Math.PI * 2);
        this.ctx.arc(0, 0, innerRadius, 0, Math.PI * 2, true);
        this.ctx.fill();
        
        // Ring highlight
        this.ctx.strokeStyle = '#ffaaaa';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.arc(-5, -5, outerRadius - 5, Math.PI, Math.PI * 1.5);
        this.ctx.stroke();
        
        // Ring inner edge
        this.ctx.strokeStyle = '#cc3333';
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        this.ctx.arc(0, 0, innerRadius, 0, Math.PI * 2);
        this.ctx.stroke();
        
        this.ctx.restore();
    }
    
    drawAimingLine() {
        if (!this.isAiming) return;
        
        const dx = this.aimCurrentX - this.aimStartX;
        const dy = this.aimCurrentY - this.aimStartY;
        
        this.ctx.setLineDash([10, 5]);
        this.ctx.strokeStyle = '#fff';
        this.ctx.lineWidth = 3;
        this.ctx.beginPath();
        this.ctx.moveTo(this.aimStartX, this.aimStartY);
        this.ctx.lineTo(this.aimCurrentX, this.aimCurrentY);
        this.ctx.stroke();
        this.ctx.setLineDash([]);
        
        // Trajectory preview
        const steps = 20;
        const velocity = this.throwPower * 0.3;
        const angle = Math.atan2(dy, dx);
        
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        for (let i = 1; i <= steps; i++) {
            const t = i / steps * 3;
            const x = this.aimStartX + Math.cos(angle) * velocity * t * 10;
            const y = this.aimStartY + Math.sin(angle) * velocity * t * 10 + this.gravity * t * t * 20;
            
            if (y > this.gameHeight) break;
            
            this.ctx.beginPath();
            this.ctx.arc(x, y, 3, 0, Math.PI * 2);
            this.ctx.fill();
        }
    }
    
    drawParticles() {
        this.particles.forEach(particle => {
            const alpha = particle.life / particle.maxLife;
            this.ctx.globalAlpha = alpha;
            
            if (particle.text) {
                this.ctx.fillStyle = particle.color;
                this.ctx.font = 'bold 16px Arial';
                this.ctx.textAlign = 'center';
                this.ctx.fillText(particle.text, particle.x, particle.y);
            } else {
                this.ctx.fillStyle = particle.color;
                this.ctx.beginPath();
                this.ctx.arc(particle.x, particle.y, particle.size * alpha, 0, Math.PI * 2);
                this.ctx.fill();
            }
        });
        this.ctx.globalAlpha = 1;
    }
    
    drawThrowingSpot() {
        if (this.throwingRing || this.ringsLeft <= 0) return;
        
        const x = this.gameWidth * 0.5;
        const y = this.gameHeight * 0.85;
        
        this.ctx.save();
        this.ctx.translate(x, y);
        
        // Platform
        this.ctx.fillStyle = '#8B4513';
        this.ctx.fillRect(-40, 10, 80, 20);
        
        this.ctx.fillStyle = '#A0522D';
        this.ctx.fillRect(-40, 10, 80, 5);
        
        // Ring stack
        for (let i = 0; i < Math.min(this.ringsLeft, 5); i++) {
            this.ctx.save();
            this.ctx.translate(0, -i * 3);
            this.drawRing(0, 0, 0, true);
            this.ctx.restore();
        }
        
        // Ring count indicator
        if (this.ringsLeft > 5) {
            this.ctx.fillStyle = '#fff';
            this.ctx.font = 'bold 14px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.strokeStyle = '#000';
            this.ctx.lineWidth = 2;
            this.ctx.strokeText(`×${this.ringsLeft}`, 0, -20);
            this.ctx.fillText(`×${this.ringsLeft}`, 0, -20);
        }
        
        this.ctx.restore();
    }
    
    gameLoop() {
        if (!this.gameRunning) return;
        
        this.ctx.clearRect(0, 0, this.gameWidth, this.gameHeight);
        
        this.updateGame();
        
        this.drawBackground();
        this.drawPegs();
        this.drawRings();
        this.drawThrowingSpot();
        this.drawAimingLine();
        this.drawParticles();
        
        requestAnimationFrame(() => this.gameLoop());
    }
    
    restartGame() {
        document.getElementById('roundCompletePopup').style.display = 'none';
        document.getElementById('gameOverPopup').style.display = 'none';
        this.resetGame();
        this.setupRound();
        this.gameRunning = true;
        this.gameLoop();
    }
}

window.addEventListener('load', () => {
    new CarnivalRingToss();
});