import net from 'net';

// Loaded before every test file by jest.base.config.json. Unit tests must not reach other machines: a request to one is
// refused at the socket, which sees jsdom's requests and Node's own fetch alike, and the test fails. Refusing is not
// enough on its own, because the code that sent the request (Beacon, for one) may catch the error.

const refused: string[] = [];
const isLocal = (host?: string) => !host || host == 'localhost' || host == '::1' || host.startsWith('127.');

function remoteAddress(args: any[]): string | undefined {
	// net.connect() hands its arguments over already normalized, as an array
	const first = Array.isArray(args[0]) ? args[0][0] : args[0];
	const { host, port, path } = typeof first == 'object' ? first : { port: first, host: args[1], path: undefined };
	if (path || (typeof port == 'string' && isNaN(Number(port))) || isLocal(typeof host == 'string' ? host : undefined)) return;
	return `${host}:${port}`;
}

export function failIfRefused(): void {
	if (!refused.length) return;
	const addresses = refused.splice(0).join(', ');
	throw new Error(
		`A unit test tried to reach another machine: ${addresses}. The request was refused.\n` +
			'It may have been sent by an earlier test in this file: the tracker sends its events and preflight 300 ms late.\n' +
			"Stub it with jest.spyOn(global.window, 'fetch').mockImplementation(...), as other tests do."
	);
}

const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (this: net.Socket, ...args: any[]) {
	const address = remoteAddress(args);
	if (!address) return connect.apply(this, args as Parameters<typeof connect>);
	refused.push(address);
	process.nextTick(() => this.destroy(new Error(`Unit tests stay offline: refused a connection to ${address}`)));
	return this;
} as typeof connect;

afterEach(failIfRefused);
afterAll(() => {
	// the next test file in this worker shares Node's modules, so put back what was there
	net.Socket.prototype.connect = connect;
	failIfRefused();
});
