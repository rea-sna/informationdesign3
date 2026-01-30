// 設定
const margin = { top: 60, right: 30, bottom: 60, left: 70 };
const width = 700 - margin.left - margin.right;
const height = 550 - margin.top - margin.bottom;

// SVG作成
const svg = d3.select('#chart')
    .append('svg')
    .attr('width', width + margin.left + margin.right)
    .attr('height', height + margin.top + margin.bottom)
    .append('g')
    .attr('transform', `translate(${margin.left},${margin.top})`);

// ツールチップ
const tooltip = d3.select('#tooltip');

// スケール
const xScale = d3.scaleLinear().range([0, width]);
const yScale = d3.scaleLinear().range([height, 0]);
const radiusScale = d3.scaleSqrt().range([3, 15]);
const colorScale = d3.scaleOrdinal(d3.schemeTableau10);

let data = [];
let selectedGenre = null;

// データ読み込み
d3.csv('spotify_datasets.csv').then(rawData => {
    // データ変換
    data = rawData.map(d => ({
        track_id: d.track_id,
        track_name: d.track_name,
        artists: d.artists,
        track_genre: d.track_genre,
        valence: +d.valence,
        energy: +d.energy,
        popularity: +d.popularity
    })).filter(d =>
        !isNaN(d.valence) &&
        !isNaN(d.energy) &&
        !isNaN(d.popularity) &&
        d.track_genre
    );

    // スケールのドメイン設定
    xScale.domain([0, 1]);
    yScale.domain([0, 1]);
    radiusScale.domain(d3.extent(data, d => d.popularity));

    // ジャンルリスト取得
    const genres = [...new Set(data.map(d => d.track_genre))].sort();
    colorScale.domain(genres);

    // 描画
    initChart();
    createLegend(genres);
    updateStats();
});

function initChart() {
    // 背景の4象限
    drawQuadrants();

    // 中央線
    svg.append('line')
        .attr('class', 'center-line')
        .attr('x1', width / 2)
        .attr('x2', width / 2)
        .attr('y1', 0)
        .attr('y2', height);

    svg.append('line')
        .attr('class', 'center-line')
        .attr('x1', 0)
        .attr('x2', width)
        .attr('y1', height / 2)
        .attr('y2', height / 2);

    // X軸
    svg.append('g')
        .attr('class', 'axis x-axis')
        .attr('transform', `translate(0,${height})`)
        .call(d3.axisBottom(xScale).ticks(5).tickFormat(d => d.toFixed(1)));

    svg.append('text')
        .attr('class', 'axis-label')
        .attr('x', width / 2)
        .attr('y', height + 45)
        .attr('text-anchor', 'middle')
        .text('Valence (ポジティブ度) →');

    // Y軸
    svg.append('g')
        .attr('class', 'axis y-axis')
        .call(d3.axisLeft(yScale).ticks(5).tickFormat(d => d.toFixed(1)));

    svg.append('text')
        .attr('class', 'axis-label')
        .attr('transform', 'rotate(-90)')
        .attr('x', -height / 2)
        .attr('y', -50)
        .attr('text-anchor', 'middle')
        .text('← Energy (エネルギー)');

    // ドットの描画
    svg.selectAll('.dot')
        .data(data)
        .join('circle')
        .attr('class', 'dot')
        .attr('cx', d => xScale(d.valence))
        .attr('cy', d => yScale(d.energy))
        .attr('r', d => radiusScale(d.popularity))
        .attr('fill', d => colorScale(d.track_genre))
        .attr('opacity', 0.3)
        .on('mouseover', handleMouseOver)
        .on('mousemove', handleMouseMove)
        .on('mouseout', handleMouseOut);
}

function drawQuadrants() {
    const quadrants = [
        { label: 'ANGRY', x: width * 0.25, y: height * 0.25, mood: 'angry' },
        { label: 'HAPPY', x: width * 0.75, y: height * 0.25, mood: 'happy' },
        { label: 'SAD', x: width * 0.25, y: height * 0.75, mood: 'sad' },
        { label: 'CHILL', x: width * 0.75, y: height * 0.75, mood: 'chill' }
    ];

    svg.selectAll('.quadrant-label')
        .data(quadrants)
        .join('text')
        .attr('class', d => `quadrant-label ${d.mood}`)
        .attr('x', d => d.x)
        .attr('y', d => d.y)
        .attr('text-anchor', 'middle')
        .attr('dominant-baseline', 'middle')
        .text(d => d.label);
}

function createLegend(genres) {
    const genreCounts = d3.rollup(data, v => v.length, d => d.track_genre);

    const legend = d3.select('#legend');

    legend.selectAll('.legend-item')
        .data(genres)
        .join('div')
        .attr('class', 'legend-item')
        .html(d => `
            <div class="legend-color" style="background: ${colorScale(d)}"></div>
            <span class="legend-text">${d}</span>
            <span class="legend-count">${genreCounts.get(d)}</span>
        `)
        .on('click', (event, genre) => toggleGenre(genre));
}

function toggleGenre(genre) {
    if (selectedGenre === genre) {
        selectedGenre = null;
        d3.selectAll('.legend-item').classed('active', false);
        svg.selectAll('.dot')
            .classed('faded', false)
            .attr('opacity', 0.7);
    } else {
        selectedGenre = genre;
        d3.selectAll('.legend-item').classed('active', (d) => d === genre);
        svg.selectAll('.dot')
            .classed('faded', d => d.track_genre !== genre)
            .attr('opacity', d => d.track_genre === genre ? 0.9 : 0.1);
    }
}

function handleMouseOver(event, d) {
    d3.select(this)
        .attr('stroke', '#fff')
        .attr('stroke-width', 2)
        .raise();

    const spotifyUrl = `https://open.spotify.com/track/${d.track_id}`;
    tooltip.html(`
        <div class="tooltip-title">${d.track_name}</div>
        <div class="tooltip-artist">${d.artists}</div>
        <div class="tooltip-genre">${d.track_genre}</div>
        <div class="tooltip-stats">
            <div class="tooltip-stat">Valence: <span>${d.valence.toFixed(3)}</span></div>
            <div class="tooltip-stat">Energy: <span>${d.energy.toFixed(3)}</span></div>
            <div class="tooltip-stat">Popularity: <span>${d.popularity}</span></div>
            <div class="tooltip-stat">Mood: <span>${getMood(d.valence, d.energy)}</span></div>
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

function handleMouseOut() {
    d3.select(this)
        .attr('stroke', 'rgba(0, 0, 0, 0.3)')
        .attr('stroke-width', 1);

    tooltip.classed('visible', false);
}

function getMood(valence, energy) {
    if (valence >= 0.5 && energy >= 0.5) return 'Happy';
    if (valence < 0.5 && energy >= 0.5) return 'Angry';
    if (valence < 0.5 && energy < 0.5) return 'Sad';
    return 'Chill';
}

function updateStats() {
    document.getElementById('total-tracks').textContent = data.length.toLocaleString();

    const genres = new Set(data.map(d => d.track_genre));
    document.getElementById('genre-count').textContent = genres.size;

    const avgValence = (data.reduce((sum, d) => sum + d.valence, 0) / data.length).toFixed(3);
    document.getElementById('avg-valence').textContent = avgValence;

    const avgEnergy = (data.reduce((sum, d) => sum + d.energy, 0) / data.length).toFixed(3);
    document.getElementById('avg-energy').textContent = avgEnergy;
}
