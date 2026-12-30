import {test,expect} from '@playwright/test'
test('studio',async({page})=>{await page.goto('/');await expect(page.locator('body')).toContainText('Folio')})