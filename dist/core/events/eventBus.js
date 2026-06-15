"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EventBus = void 0;
const events_1 = require("events");
class EventBus {
    emitter = new events_1.EventEmitter();
    constructor() {
        // Set max listeners to avoid memory leak warnings during extensive pub/sub setup
        this.emitter.setMaxListeners(50);
    }
    /**
     * Publish an event to the bus.
     */
    publish(event, payload) {
        this.emitter.emit(event, payload);
    }
    /**
     * Subscribe to an event on the bus.
     */
    subscribe(event, callback) {
        this.emitter.on(event, callback);
        // Return unsubscribe function
        return () => this.unsubscribe(event, callback);
    }
    /**
     * Unsubscribe from an event.
     */
    unsubscribe(event, callback) {
        this.emitter.off(event, callback);
    }
}
exports.EventBus = EventBus;
