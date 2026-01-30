// 設定
const margin = { top: 50, right: 50, bottom: 30, left: 50 };
const width = 1200 - margin.left - margin.right;
const height = 500 - margin.top - margin.bottom;

// 軸の定義
let dimensions = [
    { key: 'popularity', label: 'Popularity', format: d => Math.round(d) },
    { key: 'danceability', label: 'Danceability', format: d => d.toFixed(2) },
    { key: 'energy', label: 'Energy', format: d => d.toFixed(2) },
    { key: 'loudness', label: 'Loudness', format: d => d.toFixed(2) },
    { key: 'valence', label: 'Valence', format: d => d.toFixed(2) },
    { key: 'tempo', label: 'Tempo', format: d => d.toFixed(2) }
];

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
const x = d3.scalePoint()
    .range([0, width])
    .padding(0.5);

const y = {};
const brushes = {};
const brushSelections = {};

// 色スケール（popularity基準）
const colorScale = d3.scaleSequential()
    .interpolator(t => d3.interpolateRgb('rgba(100, 100, 100, 0.3)', '#1DB954')(t));

let data = [];
let filteredData = [];

// データ読み込み
d3.csv('spotify_datasets.csv').then(rawData => {
    // データ変換
    data = rawData.map(d => ({
        track_id: d.track_id,
        track_name: d.track_name,
        artists: d.artists,
        album_name: d.album_name,
        popularity: +d.popularity,
        danceability: +d.danceability,
        energy: +d.energy,
        loudness: +d.loudness,
        valence: +d.valence,
        tempo: +d.tempo
    })).filter(d =>
        !isNaN(d.popularity) &&
        !isNaN(d.danceability) &&
        !isNaN(d.energy) &&
        !isNaN(d.loudness) &&
        !isNaN(d.valence) &&
        !isNaN(d.tempo)
    );

    filteredData = [...data];

    // 色スケールのドメイン設定
    colorScale.domain(d3.extent(data, d => d.popularity));

    // 初期描画
    initChart();
    updateStats();
});

function initChart() {
    // x軸スケール設定
    x.domain(dimensions.map(d => d.key));

    // 各軸のyスケール作成
    dimensions.forEach(dim => {
        const extent = d3.extent(data, d => d[dim.key]);
        y[dim.key] = d3.scaleLinear()
            .domain(extent)
            .range([height, 0])
            .nice();
    });

    // 背景の線グループ（薄い線）
    svg.append('g')
        .attr('class', 'background-lines');

    // 前景の線グループ（ハイライト用）
    svg.append('g')
        .attr('class', 'foreground-lines');

    // 線の描画
    svg.select('.foreground-lines')
        .selectAll('.line')
        .data(data)
        .join('path')
        .attr('class', 'line')
        .attr('d', d => linePath(d))
        .style('stroke', d => colorScale(d.popularity))
        .on('mouseover', handleMouseOver)
        .on('mouseout', handleMouseOut)
        .on('click', handleClick);

    // 軸グループの作成
    const axisGroups = svg.selectAll('.dimension')
        .data(dimensions)
        .join('g')
        .attr('class', 'dimension')
        .attr('transform', d => `translate(${x(d.key)},0)`);

    // 軸線の描画
    axisGroups.each(function(dim) {
        d3.select(this)
            .append('g')
            .attr('class', 'axis')
            .call(d3.axisLeft(y[dim.key]).ticks(6).tickFormat(dim.format));
    });

    // 軸タイトル（ドラッグ可能）
    axisGroups.append('text')
        .attr('class', 'axis-title')
        .attr('y', -20)
        .attr('text-anchor', 'middle')
        .text(d => d.label)
        .call(d3.drag()
            .on('start', dragStarted)
            .on('drag', dragged)
            .on('end', dragEnded));

    // ブラシの設定
    axisGroups.each(function(dim) {
        const brush = d3.brushY()
            .extent([[-15, 0], [15, height]])
            .on('brush end', event => brushed(event, dim.key));

        brushes[dim.key] = brush;

        d3.select(this)
            .append('g')
            .attr('class', 'brush')
            .call(brush);
    });
}

function linePath(d) {
    return d3.line()(dimensions.map(dim => [x(dim.key), y[dim.key](d[dim.key])]));
}

function handleMouseOver(event, d) {
    // 線のハイライト
    d3.select(this).classed('highlighted', true).raise();

    // ツールチップ表示
    const spotifyUrl = `https://open.spotify.com/track/${d.track_id}`;
    tooltip.html(`
        <div class="tooltip-title">${d.track_name}</div>
        <div class="tooltip-artist">${d.artists}</div>
        <div class="tooltip-stats">
            <div class="tooltip-stat">Popularity: <span>${d.popularity}</span></div>
            <div class="tooltip-stat">Danceability: <span>${d.danceability.toFixed(3)}</span></div>
            <div class="tooltip-stat">Energy: <span>${d.energy.toFixed(3)}</span></div>
            <div class="tooltip-stat">Loudness: <span>${d.loudness.toFixed(3)}</span></div>
            <div class="tooltip-stat">Valence: <span>${d.valence.toFixed(3)}</span></div>
            <div class="tooltip-stat">Tempo: <span>${d.tempo.toFixed(3)}</span></div>
        </div>
        <a href="${spotifyUrl}" target="_blank" class="spotify-link">
            <svg viewBox="0 0 24 24"><path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/></svg>
            Spotifyで聴く
        </a>
    `);

    tooltip
        .style('left', (event.pageX + 15) + 'px')
        .style('top', (event.pageY - 10) + 'px')
        .classed('visible', true);
}

function handleMouseOut(event, d) {
    d3.select(this).classed('highlighted', false);
    tooltip.classed('visible', false);
}

function handleClick(event, d) {
    // クリックで固定ハイライト（トグル）
    const line = d3.select(this);
    const isClicked = line.classed('clicked');

    svg.selectAll('.line').classed('clicked', false);

    if (!isClicked) {
        line.classed('clicked', true).raise();
    }
}

function brushed(event, key) {
    if (event.selection) {
        brushSelections[key] = event.selection;
    } else {
        delete brushSelections[key];
    }

    updateFilter();
}

function updateFilter() {
    const activeFilters = Object.entries(brushSelections);

    if (activeFilters.length === 0) {
        filteredData = [...data];
        svg.selectAll('.line')
            .classed('faded', false)
            .style('stroke', d => colorScale(d.popularity));
    } else {
        filteredData = data.filter(d => {
            return activeFilters.every(([key, [y0, y1]]) => {
                const value = y[key](d[key]);
                return value >= y0 && value <= y1;
            });
        });

        svg.selectAll('.line')
            .classed('faded', d => !filteredData.includes(d))
            .style('stroke', d => filteredData.includes(d) ? colorScale(d.popularity) : 'rgba(100, 100, 100, 0.2)');
    }

    updateStats();
}

function updateStats() {
    document.getElementById('total-tracks').textContent = data.length.toLocaleString();
    document.getElementById('filtered-tracks').textContent = filteredData.length.toLocaleString();

    const avgPop = filteredData.length > 0
        ? (filteredData.reduce((sum, d) => sum + d.popularity, 0) / filteredData.length).toFixed(1)
        : '-';
    document.getElementById('avg-popularity').textContent = avgPop;
}

function resetBrushes() {
    svg.selectAll('.dimension').each(function(dim) {
        d3.select(this).select('.brush').call(brushes[dim.key].move, null);
    });

    Object.keys(brushSelections).forEach(key => delete brushSelections[key]);
    updateFilter();
}

// ドラッグによる軸の並び替え
let draggingDim = null;

function dragStarted(event, d) {
    draggingDim = d;
    d3.select(this).style('cursor', 'grabbing');
}

function dragged(event, d) {
    const newX = Math.max(0, Math.min(width, event.x));

    // 現在の位置に基づいて順序を更新
    const positions = dimensions.map(dim => ({
        dim,
        pos: dim === d ? newX : x(dim.key)
    }));

    positions.sort((a, b) => a.pos - b.pos);
    const newOrder = positions.map(p => p.dim);

    // 順序が変わったら更新
    if (JSON.stringify(newOrder.map(dim => dim.key)) !== JSON.stringify(dimensions.map(dim => dim.key))) {
        dimensions = newOrder;
        x.domain(dimensions.map(dim => dim.key));

        // 軸の位置を更新（ドラッグ中のもの以外）
        svg.selectAll('.dimension')
            .filter(dim => dim !== d)
            .transition()
            .duration(100)
            .attr('transform', dim => `translate(${x(dim.key)},0)`);

        // 線を更新
        svg.selectAll('.line')
            .transition()
            .duration(100)
            .attr('d', linePath);
    }

    // ドラッグ中の軸を追従
    d3.select(this.parentNode)
        .attr('transform', `translate(${newX},0)`);
}

function dragEnded(event, d) {
    d3.select(this).style('cursor', 'grab');

    // 最終位置に移動
    d3.select(this.parentNode)
        .transition()
        .duration(200)
        .attr('transform', `translate(${x(d.key)},0)`);

    // 線を最終更新
    svg.selectAll('.line')
        .transition()
        .duration(200)
        .attr('d', linePath);

    draggingDim = null;
}
