import { getBaseURL, SCIM_TOKEN } from "../constants";

const scimFetch = async (path: string, init: RequestInit = {}) => {
  const headers = new Headers(init.headers);
  headers.set("authorization", `Bearer ${SCIM_TOKEN}`);
  headers.set("content-type", "application/scim+json");

  const response = await fetch(`${getBaseURL()}/api/auth/scim/v2${path}`, { ...init, headers });

  if (!response.ok) {
    throw new Error(`scim ${init.method ?? "GET"} ${path} failed with ${response.status}`);
  }

  return response;
};

const findUserId = async (email: string): Promise<string | undefined> => {
  const filter = encodeURIComponent(`userName eq "${email}"`);
  const { Resources } = (await (await scimFetch(`/Users?filter=${filter}`)).json()) as {
    Resources: { id: string }[];
  };

  return Resources[0]?.id;
};

const provisionUser = async (email: string, active: boolean) => {
  const id = await findUserId(email);

  await scimFetch(id ? `/Users/${id}` : "/Users", {
    method: id ? "PUT" : "POST",
    body: JSON.stringify({
      schemas: ["urn:ietf:params:scim:schemas:core:2.0:User"],
      userName: email,
      name: { givenName: "SSO", familyName: "Leaver" },
      emails: [{ primary: true, value: email, type: "work" }],
      active,
    }),
  });
};

export const activateUser = (email: string) => provisionUser(email, true);

export const deactivateUser = (email: string) => provisionUser(email, false);
