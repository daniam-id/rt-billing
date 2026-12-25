import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

web_origin, api_origin, output = sys.argv[1:]
network = []
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True)
    try:
        page = browser.new_page(viewport={"width": 1440, "height": 1000})
        page.on("response", lambda response: network.append({
            "url": response.url, "method": response.request.method, "status": response.status
        }) if "/api/v1/" in response.url else None)
        page.goto(f"{web_origin}/login/")
        page.wait_for_load_state("networkidle")
        page.get_by_label("Email or username").fill("demo-admin")
        page.get_by_label("Password").fill("synthetic-acceptance-password")
        page.get_by_role("button", name="Sign in", exact=True).click()
        expect(page.get_by_role("heading", name="Dashboard", exact=True)).to_be_visible()
        page.wait_for_load_state("networkidle")
        expect(page.get_by_label("Period", exact=True)).to_have_value("2026-12")
        expect(page.get_by_role("region", name="Transactions", exact=True)).to_be_visible()
        page.reload()
        expect(page.get_by_role("heading", name="Dashboard", exact=True)).to_be_visible()
        page.get_by_role("link", name="Households", exact=True).click()
        expect(page.get_by_role("heading", name="Households", exact=True)).to_be_visible()
        page.get_by_role("button", name="Add Household").click()
        dialog = page.get_by_role("dialog")
        dialog.get_by_label("House Number").fill("SYN-BROWSER")
        dialog.get_by_label("Head of Family").fill("Synthetic browser household")
        dialog.get_by_role("button", name="Save", exact=True).click()
        expect(dialog).not_to_be_visible()
        expect(page.get_by_role("row").filter(has_text="SYN-BROWSER")).to_be_visible()
        page.get_by_role("link", name="Dashboard", exact=True).click()
        expect(page.get_by_role("heading", name="Dashboard", exact=True)).to_be_visible()
        page.wait_for_load_state("networkidle")
        page.screenshot(path=str(Path(output) / "runtime-dashboard.png"), full_page=True)
        page.get_by_role("button", name="Logout", exact=True).click()
        expect(page.get_by_role("button", name="Sign in", exact=True)).to_be_visible()
        assert network and all(item["url"].startswith(f"{api_origin}/api/v1/") for item in network)
        for method, suffix in [("POST", "/auth/login"), ("GET", "/dashboard"), ("POST", "/households")]:
            assert any(item["method"] == method and suffix in item["url"] and item["status"] < 300 for item in network), (method, suffix, network)
        Path(output, "browser-network.json").write_text(json.dumps(network, indent=2))
    finally:
        browser.close()
