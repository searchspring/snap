/**
 * @jest-environment node
 */
// the node environment, so that `fetch` below is Node's own and not a polyfill
import { spawnSync } from 'child_process';
import net from 'net';
import path from 'path';
import { failIfRefused } from './offline';

// reserved for examples; the guard refuses it before the name is looked up, so nothing leaves the machine
const REMOTE = 'example.com';

const connectError = (socket: net.Socket) =>
	new Promise<NodeJS.ErrnoException>((resolve) => {
		socket.on('error', resolve);
		socket.on('connect', () => resolve(new Error('connected')));
	});

describe('offline guard', () => {
	it('refuses a connection to another machine, and fails the test naming the address', async () => {
		const error = await connectError(net.connect(443, REMOTE));
		expect(error.message).toBe(`Unit tests stay offline: refused a connection to ${REMOTE}:443`);

		expect(failIfRefused).toThrow(`A unit test tried to reach another machine: ${REMOTE}:443. The request was refused.`);
		// it reports each refusal once, so the hook after this test finds nothing left
		expect(failIfRefused).not.toThrow();
	});

	it('says that an earlier test may have sent it, and what to stub', async () => {
		await connectError(new net.Socket().connect({ host: REMOTE, port: 80 }));

		expect(failIfRefused).toThrow('It may have been sent by an earlier test in this file');
	});

	it('fails the test when the code that sent the request catches the error, with Node’s own fetch', async () => {
		// fetch rejects with a TypeError from Node's realm, whose cause is the refusal
		const caught = await fetch(`http://${REMOTE}/`).catch((error) => error);
		expect(caught.cause.message).toBe(`Unit tests stay offline: refused a connection to ${REMOTE}:80`);

		expect(failIfRefused).toThrow(`${REMOTE}:80`);
	});

	it('fails a test whose code catches the error, after the test, in a run of its own', () => {
		// a child Jest, so that the failure is its own and not this file's
		const jest = require.resolve('jest/bin/jest');
		const run = spawnSync(process.execPath, [jest, '--ci', '--testRegex', 'offline\\.fixture\\.js$'], {
			cwd: path.resolve(__dirname, '../..'),
			encoding: 'utf8',
		});
		const output = run.stdout + run.stderr;

		expect(run.status).toBe(1);
		expect(output).toContain('✕ sends a request and catches the error');
		expect(output).toContain(`A unit test tried to reach another machine: ${REMOTE}:80. The request was refused.`);
		expect(output).toContain('It may have been sent by an earlier test in this file');
		expect(output).toContain("Stub it with jest.spyOn(global.window, 'fetch')");
	}, 60000);

	it('lets a connection to localhost through', async () => {
		// nothing listens on port 1, so the connection fails in the system (ECONNREFUSED), not in the guard, which sets no code
		const error = await connectError(net.connect(1, 'localhost'));
		expect(error.code).toBeDefined();
		expect(error.message).not.toContain('Unit tests stay offline');

		expect(failIfRefused).not.toThrow();
	});
});
