(function (root, factory) {
    const Orders =factory();

    if (typeof module === 'object' && module.exports) {
        module.exports = Orders;
    } else {
        root.Orders = Orders;
    }
})(typeof globalThis!== 'undefined' ? globalThis : this, function () {
    
    const MENU = ['pasta', 'burger', 'soup', 'salad'];

     function pickOrder(rng = Math.random) {
        return MENU[Math.floor(rng() * MENU.length)];
    }

    function evaluateServe(ordered, served) {
        const correct = ordered === served;

        const message = correct
            ? `Here is your ${ordered}, just as you ordered.`
            : `Here is your ${served}, even though you ordered ${ordered}.`;

        return { correct, message };
    }

    return{ MENU, pickOrder, evaluateServe };
});