/* --- ビューポート --- */
const viewportSize = { width: 0, height: 0, aspect: 2.4 };
const margin = { top: 60, right: 60, bottom: 60, left: 60 };
const chartSize = { width: 0, height: 0 };

let viewportContainer, chartContainer, axisContainer, xAxisUnit, yAxisUnit;



/* --- データセット --- */
let dataAll;



/*--- スケール ---*/
const xScale = d3.scaleTime();
const yScale = d3.scaleLinear();
const parseDate = d3.timeParse("%Y/%m/%d")
const formatDate = d3.timeFormat("%y年%m月");



/*--- アクセサー ---*/
const yAccessor = d => d.temperatureMid
const xAccessor = d => parseDate(d.date)



let getWindowSize = function () {

    console.log("getWindowSize");

    /*--- サイズを取得 ---*/
    const container = $("#viewportContainer");
    viewportSize.width = container.width();
    viewportSize.height = Math.round(viewportSize.width / viewportSize.aspect);

    chartSize.width = viewportSize.width - margin.left - margin.right;
    chartSize.height = viewportSize.height - margin.top - margin.bottom;



    /*--- 次を呼び出し ---*/
    PubSub.publish('init:viewport');

};



let initViewport = function () {

    console.log("initViewport");

    viewportContainer = d3.select("#viewportContainer")
        .append("svg")
        .attr("width", viewportSize.width)
        .attr("height", viewportSize.height)

    chartContainer = viewportContainer.append("g")
        .attr("id", "chartContainer")
        .style("transform", `translate(${margin.left
            }px, ${margin.top
            }px)`);

    axisContainer = viewportContainer.append("g")
        .attr("id", "axisContainer")
        .style("transform", `translate(${margin.left
            }px, ${margin.top
            }px)`);

    xAxisUnit = axisContainer.append("g")
        .attr("transform", "translate(-20,-10)")
        .attr("id", "xAxisUnit")
        .attr("width", 100)
        .attr("height", 100)
        .attr("text-anchor", "start")
        .append("text")
        .text("℃");
    // .text("°F");

    yAxisUnit = axisContainer.append("g")
        .attr("id", "yAxisUnit")
        .attr("transform", "translate(" +
            (viewportSize.width - margin.right - 80) + "," +
            (viewportSize.height - margin.bottom - 40) + ")")
        .attr("width", 100)
        .attr("height", 100)
        .attr("text-anchor", "start")
        .append("text")
        .text("年月");



    /*--- 次を呼び出し ---*/
    PubSub.publish('load:data');
};



let loadData = function () {

    console.log("loadData");


    /*--- データを読み込む ---*/
    Promise.all([
        d3.csv("assets/data/itoigawa_temperature.csv"),

    ]).then(function (_data) {
        console.log(_data[0]);

        /*--- 列ごとにデータ型を整理 ---*/
        _data[0].forEach(function (d) {
            d.temperatureMid = parseFloat(d["temperatureMid"]);
            d.temperatureMin = parseFloat(d["temperatureMin"]);
            d.temperatureMax = parseFloat(d["temperatureMax"]);
        });

        /*--- データを格納 ---*/
        dataAll = _.cloneDeep(_data[0]);
        _data[0] = null;



        /*--- 次を呼び出し ---*/
        PubSub.publish('parse:data');

    });

};



let parseData = function () {

    console.log("parseData");

    xScale
        .domain(d3.extent(dataAll, xAccessor))
        .range([0, chartSize.width]);

    yScale
        .domain(d3.extent(dataAll, yAccessor))
        .range([chartSize.height, 0]);



    /*--- 次を呼び出し ---*/
    PubSub.publish('draw:charts');
}



let drawCharts = function () {

    console.log("drawCharts");



    /*--- 特定期間の背景色 ---*/
    const highlightStart = parseDate("2025/8/1");
    const highlightEnd = parseDate("2025/9/24");

    chartContainer.append("rect")
        .attr("x", xScale(highlightStart))
        .attr("y", 0)
        .attr("width", xScale(highlightEnd) - xScale(highlightStart))
        .attr("height", chartSize.height)
        .attr("fill", "rgba(95, 93, 93, 0.2)");


    const highlightStart_2 = parseDate("2024/8/1");
    const highlightEnd_2 = parseDate("2024/9/24");

    chartContainer.append("rect")
        .attr("x", xScale(highlightStart_2))
        .attr("y", 0)
        .attr("width", xScale(highlightEnd_2) - xScale(highlightStart_2))
        .attr("height", chartSize.height)
        .attr("fill", "rgba(95, 93, 93, 0.2)");



    /*--- 気温に基づく色を返す関数 ---*/
    const getColorByTemperature = (temp) => {
        if (temp >= 35) return "rgb(180, 0, 104)";
        if (temp >= 30) return "rgb(255, 40, 0)";
        if (temp >= 25) return "rgb(255, 153, 0)";
        if (temp >= 20) return "rgb(250, 245, 0)";
        if (temp >= 15) return "rgb(255, 255, 150)";
        if (temp >= 10) return "rgb(255, 255, 240)";
        if (temp >= 5) return "rgb(185, 235, 255)";
        if (temp >= 0) return "rgb(0, 150, 255)";
        if (temp >= -5) return "rgb(0, 65, 255)";
        return "rgb(0, 32, 128)";
    };



    /*--- 折れ線描画（気温に応じた色で各セグメントを描画） ---*/
    for (let i = 0; i < dataAll.length - 1; i++) {
        const d1 = dataAll[i];
        const d2 = dataAll[i + 1];
        const avgTemp = (yAccessor(d1) + yAccessor(d2)) / 2;

        chartContainer.append("line")
            .attr("x1", xScale(xAccessor(d1)))
            .attr("y1", yScale(yAccessor(d1)))
            .attr("x2", xScale(xAccessor(d2)))
            .attr("y2", yScale(yAccessor(d2)))
            .attr("stroke", getColorByTemperature(avgTemp))
            .attr("stroke-width", 1);
    }


    /*--- X軸描画 ---*/
    const xAxisGenerator = d3.axisBottom().scale(xScale).tickFormat(formatDate);
    const xAxis = axisContainer.append("g").attr("id", "xAxis")
        .call(xAxisGenerator)
        .style("transform", `translateY(${chartSize.height
            }px)`);

    /*--- Y軸描画 ---*/
    const yAxisGenerator = d3.axisLeft().scale(yScale);
    const yAxis = axisContainer.append("g").attr("id", "yAxis")
        .call(yAxisGenerator);
};



PubSub.subscribe('init:windowsize', getWindowSize);
PubSub.subscribe('init:viewport', initViewport);
PubSub.subscribe('load:data', loadData);
PubSub.subscribe('parse:data', parseData);
PubSub.subscribe('draw:charts', drawCharts);

PubSub.publish('init:windowsize');