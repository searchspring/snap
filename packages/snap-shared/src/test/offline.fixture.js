/**
 * @jest-environment node
 */
// Not part of the suite: offline.test.ts runs it in a Jest of its own. It sends a request and catches the error, as
// Beacon does, so only the guard's hooks can make it fail.
it('sends a request and catches the error', async () => {
	await fetch('http://example.com/').catch(() => undefined);
});
