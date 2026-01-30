// 設定
const width = 800;
const height = 800;
const centerX = width / 2;
const centerY = height / 2;
const keyRadius = 280; // キー領域の配置半径

// 12のキー名
const keyNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

// キー領域の中心座標を計算
const keyPositions = keyNames.map((name, i) => {
    const angle = (i / 12) * 2 * Math.PI - Math.PI / 2; // 12時の位置から開始
    return {
        key: i,
        name: name,
        x: centerX + keyRadius * Math.cos(angle),
        y: centerY + keyRadius * Math.sin(angle)
    };
});

// SVG作成
const svg = d3.select('#chart')
    .append('svg')
    .attr('width', width)
    .attr('height', height);

// ツールチップ
const tooltip = d3.select('#tooltip');
const songInfo = d3.select('#song-info');

// スケール
const radiusScale = d3.scaleSqrt().range([3, 12]);

// 色定義
const majorColor = '#ffd700'; // 明るい黄色
const minorColor = '#4169e1'; // 深い青色

let data = [];
let simulation;
let vibrationTimer;

// データ読み込み
d3.csv('spotify_datasets.csv').then(rawData => {
    // データ変換（サンプリングして表示数を制限）
    const sampledData = rawData
        .filter(d =>
            d.key !== '' &&
            d.mode !== '' &&
            d.popularity !== '' &&
            d.tempo !== '' &&
            !isNaN(+d.key) &&
            !isNaN(+d.mode) &&
            !isNaN(+d.popularity) &&
            !isNaN(+d.tempo)
        )
        .slice(0, 500); // パフォーマンスのため500曲に制限

    data = sampledData.map(d => ({
        track_id: d.track_id,
        track_name: d.track_name,
        artists: d.artists,
        key: +d.key,
        mode: +d.mode,
        popularity: +d.popularity,
        tempo: +d.tempo, // 正規化されたテンポ値 (0-1)
        x: centerX + (Math.random() - 0.5) * 100,
        y: centerY + (Math.random() - 0.5) * 100,
        vx: 0,
        vy: 0,
        baseX: 0, // 振動の基準位置
        baseY: 0
    }));

    // スケールのドメイン設定
    radiusScale.domain(d3.extent(data, d => d.popularity));

    // 描画
    initChart();
    initSimulation();
    startVibration();
    updateStats();
});

function initChart() {
    // 背景の円形グラデーション
    const defs = svg.append('defs');

    const radialGradient = defs.append('radialGradient')
        .attr('id', 'background-gradient')
        .attr('cx', '50%')
        .attr('cy', '50%')
        .attr('r', '50%');

    radialGradient.append('stop')
        .attr('offset', '0%')
        .attr('stop-color', 'rgba(78, 205, 196, 0.1)');

    radialGradient.append('stop')
        .attr('offset', '100%')
        .attr('stop-color', 'transparent');

    svg.append('circle')
        .attr('cx', centerX)
        .attr('cy', centerY)
        .attr('r', keyRadius + 100)
        .attr('fill', 'url(#background-gradient)');

    // キー領域の円を描画
    svg.selectAll('.key-region')
        .data(keyPositions)
        .join('circle')
        .attr('class', 'key-region')
        .attr('cx', d => d.x)
        .attr('cy', d => d.y)
        .attr('r', 60);

    // キー名ラベル
    svg.selectAll('.key-label')
        .data(keyPositions)
        .join('text')
        .attr('class', 'key-label')
        .attr('x', d => d.x)
        .attr('y', d => d.y)
        .text(d => d.name);

    // 中央の円
    svg.append('circle')
        .attr('cx', centerX)
        .attr('cy', centerY)
        .attr('r', 80)
        .attr('fill', 'rgba(255, 255, 255, 0.02)')
        .attr('stroke', 'rgba(255, 255, 255, 0.1)')
        .attr('stroke-width', 1);

    // バブル描画用のグループ
    svg.append('g').attr('class', 'bubbles');
}

function initSimulation() {
    // 各キーへの引力を設定
    const forceX = d3.forceX(d => keyPositions[d.key].x).strength(0.1);
    const forceY = d3.forceY(d => keyPositions[d.key].y).strength(0.1);

    simulation = d3.forceSimulation(data)
        .force('x', forceX)
        .force('y', forceY)
        .force('collide', d3.forceCollide(d => radiusScale(d.popularity) + 1).strength(0.8))
        .force('center', d3.forceCenter(centerX, centerY).strength(0.01))
        .alphaDecay(0.02)
        .on('tick', ticked);

    // バブルを描画
    svg.select('.bubbles')
        .selectAll('.bubble')
        .data(data)
        .join('circle')
        .attr('class', d => `bubble ${d.mode === 1 ? 'major' : 'minor'}`)
        .attr('r', d => radiusScale(d.popularity))
        .attr('fill', d => d.mode === 1 ? majorColor : minorColor)
        .attr('opacity', 0.7)
        .on('mouseover', handleMouseOver)
        .on('mousemove', handleMouseMove)
        .on('mouseout', handleMouseOut);
}

function ticked() {
    // シミュレーション中は基準位置を更新
    data.forEach(d => {
        d.baseX = d.x;
        d.baseY = d.y;
    });

    svg.select('.bubbles')
        .selectAll('.bubble')
        .attr('cx', d => d.x)
        .attr('cy', d => d.y);
}

function startVibration() {
    let time = 0;

    vibrationTimer = d3.timer(elapsed => {
        time = elapsed * 0.001; // 秒単位に変換

        svg.select('.bubbles')
            .selectAll('.bubble')
            .attr('cx', d => {
                // テンポに比例した振動の強さと速さ
                // tempo は 0-1 の正規化値
                const intensity = d.tempo * 3; // 振動の振幅
                const speed = d.tempo * 10 + 2; // 振動の速さ
                const offsetX = Math.sin(time * speed + d.key) * intensity;
                return d.baseX + offsetX;
            })
            .attr('cy', d => {
                const intensity = d.tempo * 3;
                const speed = d.tempo * 10 + 2;
                const offsetY = Math.cos(time * speed + d.key * 0.5) * intensity;
                return d.baseY + offsetY;
            });
    });
}

function handleMouseOver(event, d) {
    d3.select(this)
        .attr('stroke', '#fff')
        .attr('stroke-width', 3)
        .attr('opacity', 1)
        .raise();

    // 中央に曲情報を表示
    songInfo.html(`
        <span class="song-name">${d.track_name}</span>
        <span class="artist-name">${d.artists}</span>
    `);

    // ツールチップ表示
    const spotifyUrl = `https://open.spotify.com/track/${d.track_id}`;
    tooltip.html(`
        <div class="tooltip-title">${d.track_name}</div>
        <div class="tooltip-artist">${d.artists}</div>
        <div class="tooltip-stats">
            <div class="tooltip-stat">Key: <span>${keyNames[d.key]}</span></div>
            <div class="tooltip-stat">Mode: <span>${d.mode === 1 ? 'Major' : 'Minor'}</span></div>
            <div class="tooltip-stat">Popularity: <span>${d.popularity}</span></div>
            <div class="tooltip-stat">Tempo: <span>${(d.tempo * 100).toFixed(0)}%</span></div>
        </div>
        <a href="${spotifyUrl}" target="_blank" class="spotify-link">
            Spotifyで聴く
        </a>
    `);

    tooltip.classed('visible', true);
}

function handleMouseMove(event) {
    tooltip
        .style('left', (event.pageX + 15) + 'px')
        .style('top', (event.pageY - 10) + 'px');
}

function handleMouseOut(event, d) {
    d3.select(this)
        .attr('stroke', 'rgba(255, 255, 255, 0.3)')
        .attr('stroke-width', 0.5)
        .attr('opacity', 0.7);

    songInfo.html(`
        <span class="song-name">楽曲にホバーしてください</span>
    `);

    tooltip.classed('visible', false);
}

function updateStats() {
    document.getElementById('total-tracks').textContent = data.length.toLocaleString();

    const majorCount = data.filter(d => d.mode === 1).length;
    const minorCount = data.filter(d => d.mode === 0).length;
    document.getElementById('major-count').textContent = majorCount.toLocaleString();
    document.getElementById('minor-count').textContent = minorCount.toLocaleString();

    const avgTempo = (data.reduce((sum, d) => sum + d.tempo, 0) / data.length * 100).toFixed(1);
    document.getElementById('avg-tempo').textContent = avgTempo + '%';
}
