const { coreEvents } = require("./core");
const { rivalEvents } = require("./rival");
const { mutationEvents } = require("./mutation");

const allEvents = [...coreEvents, ...rivalEvents, ...mutationEvents];

module.exports = { allEvents, coreEvents, rivalEvents, mutationEvents };
