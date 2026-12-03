(function (root) {
    function open(ordered, onServe) {
        const panel = document.createElement('div');

        panel.id = 'order-panel';

        Object.assign(panel.style, {
            position: 'fixed',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            background: '#ffffff',
            color: '#000000',
            padding: '20px',
            border: '2px solid black',
            borderRadius: '10px',
            zIndex: '1000',
            textAlign: 'center'
        });

        const heading = document.createElement('p');
        heading.textContent =
            `Customer Matthew P wants: ${ordered}`;

        panel.appendChild(heading);

        root.Orders.MENU.forEach(function (dish) {
            const button = document.createElement('button');

            button.textContent = dish;
            button.style.margin = '5px';
            button.style.padding = '10px';

            button.addEventListener('click', function () {
                panel.remove();
                onServe(dish);
            });

            panel.appendChild(button);
        });

        document.body.appendChild(panel);
    }

    root.OrderPanel = { open };
})(globalThis);