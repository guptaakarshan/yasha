import { setTimeout as delay } from 'node:timers/promises';

export async function waitFor(label, probe, { timeout = 20000, diagnostics = () => '' } = {}) {
  const end = Date.now() + timeout;
  do {
    const result = await probe();
    if (result) return result;
    await delay(50);
  } while (Date.now() < end);
  throw new Error('Timed out waiting for ' + label + diagnostics());
}

export async function connectDevTools(url) {
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      socket.close();
      reject(new Error('Timed out opening Chrome DevTools WebSocket'));
    }, 5000);
    socket.addEventListener('open', () => { clearTimeout(timeout); resolve(); }, { once: true });
    socket.addEventListener('error', () => {
      clearTimeout(timeout);
      reject(new Error('Could not open Chrome DevTools WebSocket'));
    }, { once: true });
  });

  let nextId = 0;
  const pending = new Map();
  const contexts = new Map();
  const loaded = new Map();
  const exceptions = [];
  let pageContext;

  function disconnect(error) {
    for (const { finish } of pending.values()) finish(error);
  }

  socket.addEventListener('close', event => disconnect(new Error('DevTools socket closed (' + event.code + ')')));
  socket.addEventListener('error', () => disconnect(new Error('DevTools socket failed')));
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.id !== undefined) {
      const request = pending.get(message.id);
      if (!request) return;
      if (message.error) {
        const { code, message: description, data } = message.error;
        const detail = data === undefined ? '' : ' ' + JSON.stringify(data);
        const error = new Error(request.method + ' protocol error (' + code + '): ' + description + detail);
        request.finish(Object.assign(error, { code }));
      } else request.finish(null, message.result);
      return;
    }
    const params = message.params;
    switch (message.method) {
      case 'Runtime.executionContextCreated': {
        const context = params.context;
        if (context.auxData?.isDefault) contexts.set(context.auxData.frameId, context);
        break;
      }
      case 'Runtime.executionContextDestroyed':
        for (const [frameId, context] of contexts) {
          if (context.id === params.executionContextId) contexts.delete(frameId);
        }
        break;
      case 'Runtime.executionContextsCleared':
        contexts.clear();
        break;
      case 'Page.lifecycleEvent':
        if (params.name === 'DOMContentLoaded') loaded.set(params.frameId, params.loaderId);
        break;
      case 'Runtime.exceptionThrown':
        exceptions.push(params.exceptionDetails.exception?.description || params.exceptionDetails.text);
        if (exceptions.length > 5) exceptions.shift();
        break;
    }
  });

  function command(method, params = {}, timeout = 25000) {
    return new Promise((resolve, reject) => {
      if (socket.readyState !== WebSocket.OPEN) return reject(new Error(method + ': DevTools socket is closed'));
      const id = ++nextId;
      const timer = setTimeout(() => finish(new Error(method + ' did not respond within ' + timeout + ' ms')), timeout);
      function finish(error, result) {
        clearTimeout(timer);
        pending.delete(id);
        if (error) reject(error); else resolve(result);
      }
      pending.set(id, { method, finish });
      try { socket.send(JSON.stringify({ id, method, params })); }
      catch (error) { finish(new Error(method + ': could not send DevTools command', { cause: error })); }
    });
  }

  const diagnostics = () => exceptions.length ? '\nRecent browser exceptions:\n' + exceptions.join('\n') : '';

  async function evaluate(label, expression, context = pageContext, timeout) {
    if (!context?.uniqueId) throw new Error(label + ': no ready default execution context');
    let response;
    try {
      response = await command('Runtime.evaluate', {
        expression, uniqueContextId: context.uniqueId, awaitPromise: true, returnByValue: true,
      }, timeout);
    } catch (error) {
      throw Object.assign(new Error(label + ': ' + error.message + diagnostics(), { cause: error }), { code: error.code });
    }
    if (response.exceptionDetails) {
      const exception = response.exceptionDetails;
      throw new Error(label + ': ' + (exception.exception?.description || exception.text) + diagnostics());
    }
    if (!response?.result || !Object.hasOwn(response.result, 'value')) {
      throw new Error(label + ': Runtime.evaluate returned no serializable value');
    }
    return response.result.value;
  }

  const frame = async () => (await command('Page.getFrameTree', {}, 5000)).frameTree.frame;

  async function load(url, reload = false) {
    const previous = await frame();
    const oldContext = contexts.get(previous.id)?.uniqueId;
    pageContext = undefined;
    const navigation = reload ? await command('Page.reload') : await command('Page.navigate', { url });
    if (navigation.errorText || navigation.isDownload) {
      throw new Error('Could not navigate to ' + url + ': ' + (navigation.errorText || 'navigation started a download'));
    }
    let observed;
    pageContext = await waitFor((reload ? 'reload of ' : 'navigation to ') + url, async () => {
      const current = await frame();
      const context = contexts.get(current.id);
      observed = { url: current.url, loader: current.loaderId, domReady: loaded.get(current.id), context: context?.id };
      if (current.loaderId === previous.loaderId || (navigation.loaderId && current.loaderId !== navigation.loaderId) ||
        current.url !== url || loaded.get(current.id) !== current.loaderId || !context?.uniqueId || context.uniqueId === oldContext) return;
      try {
        const ready = await evaluate('Storefront readiness', `location.href === ${JSON.stringify(url)} &&
          document.readyState !== 'loading' && !!document.querySelector('#root > *')`, context, 5000);
        if (ready && contexts.get(current.id) === context && (await frame()).loaderId === current.loaderId) return context;
      } catch (error) {
        // A replaced context can interrupt a read-only readiness probe. Never replay a test action.
        if (error.code !== -32000 || !/context (?:with specified id|with given id|was destroyed|not found)|Cannot find context/i.test(error.message)) throw error;
      }
    }, { diagnostics: () => '\nLast frame: ' + JSON.stringify(observed) + diagnostics() });
  }

  await command('Page.enable');
  await command('Page.setLifecycleEventsEnabled', { enabled: true });
  await command('Runtime.enable');
  return { command, evaluate, navigate: url => load(url), reload: url => load(url, true), diagnostics, close: () => socket.close() };
}
