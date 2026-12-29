import registry from '../../catalogs/plugins.json';

export type Target = { host: string; package_id: string; surfaces: string[]; capabilities: string[] };
export type Product = {
  id: string; withdrawn?: boolean; name: string; description: string; categories: string[]; license: string; maintainers: string[];
  repository: string; publisher: { id: string; public_key: string }; homepage?: string; documentation?: string;
  security?: string; icon?: string; screenshots?: string[];
  release_source: { type: string; metadata_asset: string }; targets: Target[];
};

export const products = (registry.products as Product[])
  .filter(product => !product.withdrawn)
  .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
