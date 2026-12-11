'use strict';

// The browser files register themselves on globalThis.ALT; load them the same way here.
require('../lower-thirds/js/shared/model.js');
require('../lower-thirds/js/panel/scheduler.js');
require('../lower-thirds/js/panel/actions.js');
require('../lower-thirds/js/panel/output.js');
require('../lower-thirds/js/panel/updates.js');

module.exports = globalThis.ALT;
