import {
  getIntegrationEndpointOptions,
  runIntegrationEndpointMock,
  toColumnSlug
} from "./integrationCatalog";

describe("integrationCatalog", () => {
  it("includes dedicated fixtures for Logo Tiger", () => {
    const endpoints = getIntegrationEndpointOptions("logo_tiger");

    expect(endpoints.length).toBeGreaterThan(0);
    expect(endpoints[0]?.label).toMatch(/Cari/i);
  });

  it("returns endpoint preview with inferred fields", () => {
    const endpoint = getIntegrationEndpointOptions("slack")[0];
    expect(endpoint).toBeDefined();

    const preview = runIntegrationEndpointMock("slack", endpoint!.id);
    expect(preview).not.toBeNull();
    expect(preview?.rows.length).toBeGreaterThan(0);
    expect(preview?.fields.length).toBeGreaterThan(0);
  });

  it("slugifies field names", () => {
    expect(toColumnSlug("Cari Kod")).toBe("cari_kod");
    expect(toColumnSlug("  Vergi-No  ")).toBe("vergi_no");
  });
});
