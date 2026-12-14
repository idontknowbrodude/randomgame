# House of Chance

A browser-based casino simulator. Play slots, blackjack, five-card draw poker, roulette, and the Chicken Road and Cup Pong minigames; build your floor through the GambleHouse, automate tables, then rebirth to unlock the Market Computer.

Enter **3D CASINO** for a first-person walk through the casino. Use **WASD** to move, click the scene to look around with the mouse, and press **E** at a lit station to open its existing game page. The floor, GambleHouse, card tables, roulette, Market Computer, Warehouse, and Minigames are all accessible from their stations. On touch screens, use the on-screen movement controls; use **EXIT 3D** to return to the standard interface.

The floor supports up to five Lucky Penny slots and a separate $10 Double Down slot. The Warehouse page lets you store and restore Lucky Penny machines without resetting their shop price. Purchase the Warehouse Auto-Spinner upgrade to make stored Lucky Penny machines roll every 3 seconds, wagering $5 per machine; machines on the floor never auto-spin. DealerBots play blackjack and poker hands every 6 seconds. Slots and bots can win or lose, including offline for up to 8 hours.

Blackjack uses hit/stand decisions, poker is five-card draw, and the roulette wheel animates each spin. Roulette and minigame bets can be any amount up to your bankroll, with no configured bankroll or wager ceiling. The five-slot limit counts machines both on the floor and in storage.
Chicken Road raises its payout multiplier with each safe crossing and ends the run on a 1-in-5 chance; cash out any time after the first crossing. Cup Pong pays 4× for the winning cup.
Typing `112212` at the end of the roulette bet field opens the admin panel, even if the default bet is still in the field. You can also open it by clicking any page's "HOUSE OF CHANCE" footer label five times. The panel can adjust bankroll, slot level, unlocks, reputation, and statistics, or restart your saved progress. Store one or all Lucky Penny machines in the Warehouse, where each has its own bay; Double Down can also be stored.

## Run

Open `index.html` in a modern browser. Progress is saved locally in your browser.

The stock market is a fictional in-game market with prices that update every second; it does not connect to real financial markets.