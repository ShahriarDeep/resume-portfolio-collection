import { account } from "../../../server";
export async function GET(request: Request) {
  return (await account()).handler(request);
}
export const POST = GET;
