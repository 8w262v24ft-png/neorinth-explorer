// Neorinth nutzt keine Chain-Registry. Die Aufrufer fangen den Fehler ab und zeigen dann keine Zusatzdaten.
const keineRegistry = (..._: unknown[]): Promise<any> => Promise.reject(new Error('Keine Chain-Registry vorhanden'));

export default class ChainRegistryClient {
    fetchChainInfo = keineRegistry;
    fetchAssetsList = keineRegistry;
    fetchIBCPaths = keineRegistry;
    fetchIBCPathInfo = keineRegistry;
}
