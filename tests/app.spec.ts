import {test,expect,Page} from '@playwright/test'
const password='fictional-passphrase-123'
async function register(page:Page,email:string){
 await page.goto('/')
 await page.getByRole('button',{name:'Sign up'}).click()
 await page.getByLabel('Email',{exact:true}).fill(email)
 await page.getByLabel('Password',{exact:true}).fill(password)
 const submit=page.getByRole('button',{name:'Sign up'})
 await page.getByLabel('Invite code').fill('wrong')
 await submit.click()
 await expect(page.getByRole('status')).toContainText('Invalid invite')
 await page.getByLabel('Invite code').fill(process.env.INVITE_CODE!)
 await submit.click()
 await expect(page.getByText('My resumes')).toBeVisible()
}
test('invite, login, editing, isolation, sharing and export',async({page,browser})=>{
 test.setTimeout(90000)
 const stamp=Date.now(),email=stamp+'@example.org'
 await register(page,email)
 await page.getByText('Log out').click()
 await page.getByLabel('Email',{exact:true}).fill(email)
 await page.getByLabel('Password',{exact:true}).fill(password)
 await page.getByRole('button',{name:'Log in'}).click()
 await page.getByText('Use sample').click()
 await page.getByLabel('name',{exact:true}).fill('Test Author')
 await page.locator('aside').getByText('Share',{exact:true}).click()
 await page.getByLabel('Slug').fill('test-'+stamp)
 await page.getByLabel('Visibility').selectOption('unlisted')
 const link='/p/test-'+stamp
 await expect(page.locator('aside a[href$="'+link+'"]')).toBeVisible()
 const row=(await (await page.request.get('/api/studio')).json()).rows[0]
 expect(row.body.name).toBe('Test Author')
 const guest=await browser.newPage({baseURL:'http://localhost:3000'})
 await guest.goto(link)
 await expect(guest.getByRole('heading',{name:'Test Author'})).toBeVisible()
 await register(guest,'other'+email)
 const headers={origin:'http://localhost:3000'}
 expect((await guest.request.post('/api/studio',{headers,data:row})).status()).toBe(409)
 expect((await guest.request.post('/api/studio',{headers,data:{remove:row.id}})).status()).toBe(404)
 await page.locator('aside').getByText('Export',{exact:true}).click()
 for(const name of ['ATS PDF','DOCX','Website ZIP']){
 const pending=page.waitForEvent('download')
 await page.getByRole('button',{name,exact:true}).click()
 expect(await (await pending).failure()).toBeNull()
 }
 expect((await page.pdf()).length).toBeGreaterThan(1000)
 await page.getByText('Unpublish').click()
 await expect.poll(async()=> (await guest.request.get(link)).status()).toBe(404)
 await guest.close()
})