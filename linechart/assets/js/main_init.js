


let getWindowSize = function() {

    console.log("getWindowSize");

    /*--- 次を呼び出し ---*/
    PubSub.publish('init:viewport');
};



let initViewport = function() {

    console.log("initViewport");

    /*--- 次を呼び出し ---*/
    PubSub.publish('load:data');
};



let loadData = function() {

    console.log("loadData");

    /*--- 次を呼び出し ---*/
    PubSub.publish('parse:data');
};



let parseData = function() {

    console.log("parseData");

    /*--- 次を呼び出し ---*/
    PubSub.publish('draw:charts');
}



let drawCharts = function() {

    console.log("drawCharts");

};



PubSub.subscribe('init:windowsize', getWindowSize);
PubSub.subscribe('init:viewport', initViewport);
PubSub.subscribe('load:data', loadData);
PubSub.subscribe('parse:data', parseData);
PubSub.subscribe('draw:charts', drawCharts);

PubSub.publish('init:windowsize');