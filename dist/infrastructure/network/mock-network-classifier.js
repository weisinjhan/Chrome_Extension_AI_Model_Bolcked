export class MockNetworkClassifier {
    async classify(context) {
        let hostname;
        try {
            hostname = new URL(context.finalUrl ?? context.url).hostname;
        }
        catch {
            hostname = undefined;
        }
        return {
            type: "external",
            strategy: "static-mock-external",
            ...(hostname === undefined ? {} : { hostname }),
            reasonCode: "MOCK_EXTERNAL_NETWORK"
        };
    }
}
