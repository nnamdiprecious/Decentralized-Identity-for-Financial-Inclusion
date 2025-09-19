import { describe, it, expect, beforeEach } from "vitest";
import { stringAsciiCV, stringUtf8CV, uintCV, buffCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_PUBLIC_KEY = 101;
const ERR_INVALID_NAME = 102;
const ERR_INVALID_EMAIL = 103;
const ERR_INVALID_BIO = 104;
const ERR_INVALID_AVATAR = 105;
const ERR_IDENTITY_ALREADY_EXISTS = 106;
const ERR_IDENTITY_NOT_FOUND = 107;
const ERR_INVALID_TIMESTAMP = 108;
const ERR_AUTHORITY_NOT_VERIFIED = 109;
const ERR_INVALID_VERIFICATION_LEVEL = 110;
const ERR_INVALID_STATUS = 111;
const ERR_UPDATE_NOT_ALLOWED = 112;
const ERR_INVALID_UPDATE_PARAM = 113;
const ERR_MAX_IDENTITIES_EXCEEDED = 114;
const ERR_INVALID_COUNTRY = 115;
const ERR_INVALID_AGE = 116;
const ERR_INVALID_GENDER = 117;
const ERR_INVALID_LOCATION = 118;
const ERR_INVALID_LANGUAGE = 119;
const ERR_INVALID_ROLE = 120;

interface Identity {
  publicKey: Uint8Array;
  name: string;
  email: string;
  bio: string;
  avatar: string;
  createdAt: number;
  updatedAt: number;
  owner: string;
  verificationLevel: number;
  status: boolean;
  country: string;
  age: number;
  gender: string;
  location: string;
  language: string;
  role: string;
}

interface IdentityUpdate {
  updateName: string;
  updateEmail: string;
  updateBio: string;
  updateTimestamp: number;
  updater: string;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class IdentityRegistryMock {
  state: {
    nextIdentityId: number;
    maxIdentities: number;
    registrationFee: number;
    authorityContract: string | null;
    identities: Map<number, Identity>;
    identityUpdates: Map<number, IdentityUpdate>;
    identitiesByPrincipal: Map<string, number>;
    identitiesByPublicKey: Map<string, number>;
  } = {
    nextIdentityId: 0,
    maxIdentities: 1000000,
    registrationFee: 500,
    authorityContract: null,
    identities: new Map(),
    identityUpdates: new Map(),
    identitiesByPrincipal: new Map(),
    identitiesByPublicKey: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";
  stxTransfers: Array<{ amount: number; from: string; to: string | null }> = [];

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextIdentityId: 0,
      maxIdentities: 1000000,
      registrationFee: 500,
      authorityContract: null,
      identities: new Map(),
      identityUpdates: new Map(),
      identitiesByPrincipal: new Map(),
      identitiesByPublicKey: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
    this.stxTransfers = [];
  }

  setAuthorityContract(contractPrincipal: string): Result<boolean> {
    if (contractPrincipal === "SP000000000000000000002Q6VF78") {
      return { ok: false, value: false };
    }
    if (this.state.authorityContract !== null) {
      return { ok: false, value: false };
    }
    this.state.authorityContract = contractPrincipal;
    return { ok: true, value: true };
  }

  setRegistrationFee(newFee: number): Result<boolean> {
    if (newFee < 0) return { ok: false, value: false };
    if (!this.state.authorityContract) return { ok: false, value: false };
    this.state.registrationFee = newFee;
    return { ok: true, value: true };
  }

  setMaxIdentities(newMax: number): Result<boolean> {
    if (newMax <= 0) return { ok: false, value: false };
    if (!this.state.authorityContract) return { ok: false, value: false };
    this.state.maxIdentities = newMax;
    return { ok: true, value: true };
  }

  registerIdentity(
    publicKey: Uint8Array,
    name: string,
    email: string,
    bio: string,
    avatar: string,
    verificationLevel: number,
    country: string,
    age: number,
    gender: string,
    location: string,
    language: string,
    role: string
  ): Result<number> {
    if (this.state.nextIdentityId >= this.state.maxIdentities) return { ok: false, value: ERR_MAX_IDENTITIES_EXCEEDED };
    if (publicKey.length !== 33) return { ok: false, value: ERR_INVALID_PUBLIC_KEY };
    if (!name || name.length > 50) return { ok: false, value: ERR_INVALID_NAME };
    if (email.length > 100) return { ok: false, value: ERR_INVALID_EMAIL };
    if (bio.length > 500) return { ok: false, value: ERR_INVALID_BIO };
    if (avatar.length > 256) return { ok: false, value: ERR_INVALID_AVATAR };
    if (verificationLevel > 5) return { ok: false, value: ERR_INVALID_VERIFICATION_LEVEL };
    if (country.length > 50) return { ok: false, value: ERR_INVALID_COUNTRY };
    if (age < 18 || age > 120) return { ok: false, value: ERR_INVALID_AGE };
    if (gender.length > 20) return { ok: false, value: ERR_INVALID_GENDER };
    if (location.length > 100) return { ok: false, value: ERR_INVALID_LOCATION };
    if (language.length > 20) return { ok: false, value: ERR_INVALID_LANGUAGE };
    if (role.length > 50) return { ok: false, value: ERR_INVALID_ROLE };
    if (this.state.identitiesByPrincipal.has(this.caller)) return { ok: false, value: ERR_IDENTITY_ALREADY_EXISTS };
    const pubKeyStr = publicKey.toString();
    if (this.state.identitiesByPublicKey.has(pubKeyStr)) return { ok: false, value: ERR_IDENTITY_ALREADY_EXISTS };
    if (!this.state.authorityContract) return { ok: false, value: ERR_AUTHORITY_NOT_VERIFIED };

    this.stxTransfers.push({ amount: this.state.registrationFee, from: this.caller, to: this.state.authorityContract });

    const id = this.state.nextIdentityId;
    const identity: Identity = {
      publicKey,
      name,
      email,
      bio,
      avatar,
      createdAt: this.blockHeight,
      updatedAt: this.blockHeight,
      owner: this.caller,
      verificationLevel,
      status: true,
      country,
      age,
      gender,
      location,
      language,
      role,
    };
    this.state.identities.set(id, identity);
    this.state.identitiesByPrincipal.set(this.caller, id);
    this.state.identitiesByPublicKey.set(pubKeyStr, id);
    this.state.nextIdentityId++;
    return { ok: true, value: id };
  }

  getIdentity(id: number): Identity | null {
    return this.state.identities.get(id) || null;
  }

  updateIdentity(id: number, updateName: string, updateEmail: string, updateBio: string): Result<boolean> {
    const identity = this.state.identities.get(id);
    if (!identity) return { ok: false, value: false };
    if (identity.owner !== this.caller) return { ok: false, value: false };
    if (!updateName || updateName.length > 50) return { ok: false, value: false };
    if (updateEmail.length > 100) return { ok: false, value: false };
    if (updateBio.length > 500) return { ok: false, value: false };

    const updated: Identity = {
      ...identity,
      name: updateName,
      email: updateEmail,
      bio: updateBio,
      updatedAt: this.blockHeight,
    };
    this.state.identities.set(id, updated);
    this.state.identityUpdates.set(id, {
      updateName,
      updateEmail,
      updateBio,
      updateTimestamp: this.blockHeight,
      updater: this.caller,
    });
    return { ok: true, value: true };
  }

  deactivateIdentity(id: number): Result<boolean> {
    const identity = this.state.identities.get(id);
    if (!identity) return { ok: false, value: false };
    if (identity.owner !== this.caller) return { ok: false, value: false };
    if (!identity.status) return { ok: false, value: false };
    this.state.identities.set(id, { ...identity, status: false });
    return { ok: true, value: true };
  }

  activateIdentity(id: number): Result<boolean> {
    const identity = this.state.identities.get(id);
    if (!identity) return { ok: false, value: false };
    if (identity.owner !== this.caller) return { ok: false, value: false };
    if (identity.status) return { ok: false, value: false };
    this.state.identities.set(id, { ...identity, status: true });
    return { ok: true, value: true };
  }

  verifyIdentity(id: number, level: number): Result<boolean> {
    const identity = this.state.identities.get(id);
    if (!identity) return { ok: false, value: false };
    if (!this.state.authorityContract) return { ok: false, value: false };
    if (this.caller !== this.state.authorityContract) return { ok: false, value: false };
    if (level > 5) return { ok: false, value: false };
    this.state.identities.set(id, { ...identity, verificationLevel: level });
    return { ok: true, value: true };
  }

  getIdentityCount(): Result<number> {
    return { ok: true, value: this.state.nextIdentityId };
  }

  checkIdentityExistence(principal: string): Result<boolean> {
    return { ok: true, value: this.state.identitiesByPrincipal.has(principal) };
  }
}

describe("IdentityRegistry", () => {
  let contract: IdentityRegistryMock;

  beforeEach(() => {
    contract = new IdentityRegistryMock();
    contract.reset();
  });

  it("registers an identity successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const publicKey = new Uint8Array(33).fill(1);
    const result = contract.registerIdentity(
      publicKey,
      "JohnDoe",
      "john@example.com",
      "Bio here",
      "avatar.url",
      1,
      "USA",
      25,
      "Male",
      "New York",
      "English",
      "User"
    );
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);

    const identity = contract.getIdentity(0);
    expect(identity?.name).toBe("JohnDoe");
    expect(identity?.email).toBe("john@example.com");
    expect(identity?.bio).toBe("Bio here");
    expect(identity?.verificationLevel).toBe(1);
    expect(identity?.status).toBe(true);
    expect(contract.stxTransfers).toEqual([{ amount: 500, from: "ST1TEST", to: "ST2TEST" }]);
  });

  it("rejects duplicate identities by principal", () => {
    contract.setAuthorityContract("ST2TEST");
    const publicKey1 = new Uint8Array(33).fill(1);
    const publicKey2 = new Uint8Array(33).fill(2);
    contract.registerIdentity(
      publicKey1,
      "JohnDoe",
      "john@example.com",
      "Bio here",
      "avatar.url",
      1,
      "USA",
      25,
      "Male",
      "New York",
      "English",
      "User"
    );
    const result = contract.registerIdentity(
      publicKey2,
      "JaneDoe",
      "jane@example.com",
      "Bio there",
      "avatar2.url",
      2,
      "Canada",
      30,
      "Female",
      "Toronto",
      "French",
      "Admin"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_IDENTITY_ALREADY_EXISTS);
  });

  it("rejects duplicate identities by public key", () => {
    contract.setAuthorityContract("ST2TEST");
    const publicKey = new Uint8Array(33).fill(1);
    contract.registerIdentity(
      publicKey,
      "JohnDoe",
      "john@example.com",
      "Bio here",
      "avatar.url",
      1,
      "USA",
      25,
      "Male",
      "New York",
      "English",
      "User"
    );
    contract.caller = "ST3TEST";
    const result = contract.registerIdentity(
      publicKey,
      "JaneDoe",
      "jane@example.com",
      "Bio there",
      "avatar2.url",
      2,
      "Canada",
      30,
      "Female",
      "Toronto",
      "French",
      "Admin"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_IDENTITY_ALREADY_EXISTS);
  });

  it("rejects registration without authority contract", () => {
    const publicKey = new Uint8Array(33).fill(1);
    const result = contract.registerIdentity(
      publicKey,
      "JohnDoe",
      "john@example.com",
      "Bio here",
      "avatar.url",
      1,
      "USA",
      25,
      "Male",
      "New York",
      "English",
      "User"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_AUTHORITY_NOT_VERIFIED);
  });

  it("rejects invalid public key length", () => {
    contract.setAuthorityContract("ST2TEST");
    const publicKey = new Uint8Array(32).fill(1);
    const result = contract.registerIdentity(
      publicKey,
      "JohnDoe",
      "john@example.com",
      "Bio here",
      "avatar.url",
      1,
      "USA",
      25,
      "Male",
      "New York",
      "English",
      "User"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_PUBLIC_KEY);
  });

  it("rejects invalid name", () => {
    contract.setAuthorityContract("ST2TEST");
    const publicKey = new Uint8Array(33).fill(1);
    const result = contract.registerIdentity(
      publicKey,
      "",
      "john@example.com",
      "Bio here",
      "avatar.url",
      1,
      "USA",
      25,
      "Male",
      "New York",
      "English",
      "User"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_NAME);
  });

  it("updates an identity successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const publicKey = new Uint8Array(33).fill(1);
    contract.registerIdentity(
      publicKey,
      "JohnDoe",
      "john@example.com",
      "Bio here",
      "avatar.url",
      1,
      "USA",
      25,
      "Male",
      "New York",
      "English",
      "User"
    );
    const result = contract.updateIdentity(0, "JohnUpdated", "updated@example.com", "Updated bio");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const identity = contract.getIdentity(0);
    expect(identity?.name).toBe("JohnUpdated");
    expect(identity?.email).toBe("updated@example.com");
    expect(identity?.bio).toBe("Updated bio");
    const update = contract.state.identityUpdates.get(0);
    expect(update?.updateName).toBe("JohnUpdated");
    expect(update?.updateEmail).toBe("updated@example.com");
    expect(update?.updateBio).toBe("Updated bio");
    expect(update?.updater).toBe("ST1TEST");
  });

  it("rejects update for non-existent identity", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.updateIdentity(99, "JohnUpdated", "updated@example.com", "Updated bio");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("rejects update by non-owner", () => {
    contract.setAuthorityContract("ST2TEST");
    const publicKey = new Uint8Array(33).fill(1);
    contract.registerIdentity(
      publicKey,
      "JohnDoe",
      "john@example.com",
      "Bio here",
      "avatar.url",
      1,
      "USA",
      25,
      "Male",
      "New York",
      "English",
      "User"
    );
    contract.caller = "ST3FAKE";
    const result = contract.updateIdentity(0, "JohnUpdated", "updated@example.com", "Updated bio");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("deactivates an identity successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const publicKey = new Uint8Array(33).fill(1);
    contract.registerIdentity(
      publicKey,
      "JohnDoe",
      "john@example.com",
      "Bio here",
      "avatar.url",
      1,
      "USA",
      25,
      "Male",
      "New York",
      "English",
      "User"
    );
    const result = contract.deactivateIdentity(0);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const identity = contract.getIdentity(0);
    expect(identity?.status).toBe(false);
  });

  it("activates an identity successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const publicKey = new Uint8Array(33).fill(1);
    contract.registerIdentity(
      publicKey,
      "JohnDoe",
      "john@example.com",
      "Bio here",
      "avatar.url",
      1,
      "USA",
      25,
      "Male",
      "New York",
      "English",
      "User"
    );
    contract.deactivateIdentity(0);
    const result = contract.activateIdentity(0);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const identity = contract.getIdentity(0);
    expect(identity?.status).toBe(true);
  });

  it("verifies an identity successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const publicKey = new Uint8Array(33).fill(1);
    contract.registerIdentity(
      publicKey,
      "JohnDoe",
      "john@example.com",
      "Bio here",
      "avatar.url",
      1,
      "USA",
      25,
      "Male",
      "New York",
      "English",
      "User"
    );
    contract.caller = "ST2TEST";
    const result = contract.verifyIdentity(0, 3);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const identity = contract.getIdentity(0);
    expect(identity?.verificationLevel).toBe(3);
  });

  it("rejects verification by non-authority", () => {
    contract.setAuthorityContract("ST2TEST");
    const publicKey = new Uint8Array(33).fill(1);
    contract.registerIdentity(
      publicKey,
      "JohnDoe",
      "john@example.com",
      "Bio here",
      "avatar.url",
      1,
      "USA",
      25,
      "Male",
      "New York",
      "English",
      "User"
    );
    const result = contract.verifyIdentity(0, 3);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("sets registration fee successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.setRegistrationFee(1000);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.registrationFee).toBe(1000);
    const publicKey = new Uint8Array(33).fill(1);
    contract.registerIdentity(
      publicKey,
      "JohnDoe",
      "john@example.com",
      "Bio here",
      "avatar.url",
      1,
      "USA",
      25,
      "Male",
      "New York",
      "English",
      "User"
    );
    expect(contract.stxTransfers).toEqual([{ amount: 1000, from: "ST1TEST", to: "ST2TEST" }]);
  });

  it("returns correct identity count", () => {
    contract.setAuthorityContract("ST2TEST");
    const publicKey1 = new Uint8Array(33).fill(1);
    const publicKey2 = new Uint8Array(33).fill(2);
    contract.registerIdentity(
      publicKey1,
      "JohnDoe",
      "john@example.com",
      "Bio here",
      "avatar.url",
      1,
      "USA",
      25,
      "Male",
      "New York",
      "English",
      "User"
    );
    contract.caller = "ST3TEST";
    contract.registerIdentity(
      publicKey2,
      "JaneDoe",
      "jane@example.com",
      "Bio there",
      "avatar2.url",
      2,
      "Canada",
      30,
      "Female",
      "Toronto",
      "French",
      "Admin"
    );
    const result = contract.getIdentityCount();
    expect(result.ok).toBe(true);
    expect(result.value).toBe(2);
  });

  it("checks identity existence correctly", () => {
    contract.setAuthorityContract("ST2TEST");
    const publicKey = new Uint8Array(33).fill(1);
    contract.registerIdentity(
      publicKey,
      "JohnDoe",
      "john@example.com",
      "Bio here",
      "avatar.url",
      1,
      "USA",
      25,
      "Male",
      "New York",
      "English",
      "User"
    );
    const result = contract.checkIdentityExistence("ST1TEST");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const result2 = contract.checkIdentityExistence("ST4NON");
    expect(result2.ok).toBe(true);
    expect(result2.value).toBe(false);
  });

  it("rejects registration with max identities exceeded", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.setMaxIdentities(1);
    const publicKey1 = new Uint8Array(33).fill(1);
    contract.registerIdentity(
      publicKey1,
      "JohnDoe",
      "john@example.com",
      "Bio here",
      "avatar.url",
      1,
      "USA",
      25,
      "Male",
      "New York",
      "English",
      "User"
    );
    const publicKey2 = new Uint8Array(33).fill(2);
    const result = contract.registerIdentity(
      publicKey2,
      "JaneDoe",
      "jane@example.com",
      "Bio there",
      "avatar2.url",
      2,
      "Canada",
      30,
      "Female",
      "Toronto",
      "French",
      "Admin"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MAX_IDENTITIES_EXCEEDED);
  });

  it("sets authority contract successfully", () => {
    const result = contract.setAuthorityContract("ST2TEST");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.authorityContract).toBe("ST2TEST");
  });

  it("rejects invalid authority contract", () => {
    const result = contract.setAuthorityContract("SP000000000000000000002Q6VF78");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });
});