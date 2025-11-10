# Heavy Equipment RWA Token - Deployment Documentation

## Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Smart Contracts](#smart-contracts)
4. [Deployment Process](#deployment-process)
5. [Post-Deployment Configuration](#post-deployment-configuration)
6. [Testing & Verification](#testing--verification)
7. [Common Issues & Troubleshooting](#common-issues--troubleshooting)
8. [Security Considerations](#security-considerations)
9. [API Reference](#api-reference)

---

## Overview

### What is Heavy Equipment RWA Token?

The Heavy Equipment RWA (Real World Asset) Token is an ERC-3643 compliant security token system designed to tokenize heavy equipment as digital assets on the blockchain. It combines:

- **Regulatory Compliance**: Built on the ERC-3643 standard with KYC/AML verification
- **Asset Management**: Comprehensive equipment tracking, valuation, and maintenance records
- **Identity Management**: ONCHAINID integration for investor verification
- **Modular Compliance**: Flexible compliance rules for different jurisdictions

### Key Features

- ✅ Equipment registration with detailed metadata
- ✅ Real-time valuation tracking
- ✅ Maintenance history recording
- ✅ KYC/AML compliance checks
- ✅ Automated investor verification
- ✅ Multi-jurisdictional support
- ✅ Role-based access control
- ✅ Token minting tied to equipment value

---

## Architecture

### System Components

```
┌─────────────────────────────────────────────────────────────┐
│                  HeavyEquipmentRWA Token                     │
│  (Custom ERC-3643 Token + Equipment Management)             │
└──────────────────────┬──────────────────────────────────────┘
                       │
        ┌──────────────┼──────────────┐
        │              │              │
        ▼              ▼              ▼
┌──────────────┐ ┌──────────┐ ┌──────────────┐
│  Identity    │ │ Modular  │ │   Claim      │
│  Registry    │ │Compliance│ │   Issuer     │
└──────┬───────┘ └────┬─────┘ └──────┬───────┘
       │              │               │
       ▼              ▼               ▼
┌──────────────────────────────────────────┐
│         Supporting Registries             │
│  • ClaimTopicsRegistry                   │
│  • TrustedIssuersRegistry                │
│  • IdentityRegistryStorage               │
└──────────────────────────────────────────┘
```

### Contract Relationships

```mermaid
graph TD
    A[HeavyEquipmentRWA Token] --> B[IdentityRegistry]
    A --> C[ModularCompliance]
    B --> D[IdentityRegistryStorage]
    B --> E[ClaimTopicsRegistry]
    B --> F[TrustedIssuersRegistry]
    F --> G[ClaimIssuer]
    G --> H[ONCHAINID Identities]
    B --> H
```

---

## Smart Contracts

### Core Contracts

#### 1. HeavyEquipmentRWA.sol

**Purpose**: Main token contract with equipment management capabilities

**Key Functions**:

```solidity
// Equipment Management
registerEquipment(EquipmentParams) → uint256
updateEquipmentValue(uint256 id, uint256 value, string appraiser, string hash)
recordMaintenance(uint256 id, string desc, uint256 cost, string by, string hash, uint256 next)
updateLocation(uint256 id, string location)
updateStatus(uint256 id, bool active, bool operational)

// Token Operations
mintTokens(address to, uint256 amount)
burnTokens(address from, uint256 amount)

// View Functions
getEquipmentInfo(uint256 id) → Equipment
getNetAssetValue() → uint256
getMaintenanceHistory(uint256 id) → MaintenanceRecord[]
getValuationHistory(uint256 id) → ValuationRecord[]
```

**State Variables**:

- `equipmentCounter`: Tracks total equipment registered
- `minimumEquipmentValue`: Minimum value threshold (default: 1,000,000)
- `totalEquipmentValue`: Sum of all equipment values
- `equipments`: Mapping of equipment ID to Equipment struct
- `serialNumberToId`: Maps serial numbers to equipment IDs

#### 2. Token.sol

**Purpose**: Base ERC-3643 compliant token with compliance checks

**Key Functions**:

```solidity
// Standard ERC-20
transfer(address to, uint256 amount) → bool
transferFrom(address from, address to, uint256 amount) → bool
approve(address spender, uint256 amount) → bool
balanceOf(address account) → uint256

// ERC-3643 Specific
forcedTransfer(address from, address to, uint256 amount) → bool
mint(address to, uint256 amount)
burn(address from, uint256 amount)
setAddressFrozen(address user, bool freeze)
freezePartialTokens(address user, uint256 amount)
recoveryAddress(address lost, address new, address onchainID) → bool

// Token Management
pause()
unpause()
setIdentityRegistry(address registry)
setCompliance(address compliance)
```

#### 3. IdentityRegistry.sol

**Purpose**: Manages investor identities and verification

**Key Functions**:

```solidity
registerIdentity(address user, IIdentity identity, uint16 country)
updateIdentity(address user, IIdentity identity)
deleteIdentity(address user)
isVerified(address user) → bool
identity(address user) → IIdentity
contains(address user) → bool
```

**Verification Logic**:

```
isVerified() = true IF:
1. Identity exists in storage
2. All required claim topics are present
3. Claims are signed by trusted issuers
4. Claims are currently valid
```

#### 4. Identity.sol (ONCHAINID)

**Purpose**: Digital identity for investors with claims management

**Key Functions**:

```solidity
// Key Management
addKey(bytes32 key, uint256 purpose, uint256 keyType) → bool
removeKey(bytes32 key, uint256 purpose) → bool
keyHasPurpose(bytes32 key, uint256 purpose) → bool

// Claim Management
addClaim(uint256 topic, uint256 scheme, address issuer, bytes sig, bytes data, string uri) → bytes32
removeClaim(bytes32 claimId) → bool
getClaim(bytes32 claimId) → (topic, scheme, issuer, sig, data, uri)
isClaimValid(IIdentity identity, uint256 topic, bytes sig, bytes data) → bool
```

**Key Purposes**:

- `1`: MANAGEMENT - Can manage the identity
- `2`: ACTION - Can perform actions
- `3`: CLAIM - Can sign claims on other identities
- `4`: ENCRYPTION - Can encrypt data

#### 5. ClaimIssuer.sol

**Purpose**: Issues and validates claims for investor verification

**Key Functions**:

```solidity
isClaimValid(IIdentity identity, uint256 topic, bytes signature, bytes data) → bool
revokeClaim(bytes32 claimId) → bool
```

#### 6. ModularCompliance.sol

**Purpose**: Enforces regulatory compliance rules

**Key Functions**:

```solidity
canTransfer(address from, address to, uint256 amount) → bool
transferred(address from, address to, uint256 amount)
created(address to, uint256 amount)
destroyed(address from, uint256 amount)
bindToken(address token)
unbindToken(address token)
```

### Registry Contracts

#### ClaimTopicsRegistry.sol

Maintains list of required claim topics (e.g., KYC=1, AML=2, Accredited=3)

#### TrustedIssuersRegistry.sol

Manages authorized claim issuers and their permitted claim topics

#### IdentityRegistryStorage.sol

Persistent storage for identity data, separated from business logic

---

## Deployment Process

### Prerequisites

**Required Tools**:

- Node.js v18+
- Hardhat
- TypeScript
- OpenZeppelin Contracts
- ERC-3643 Contracts (`@erc3643/token`, `@onchain-id/solidity`)

**Required Accounts**:

- **Account 0**: Token Owner (contract deployer)
- **Account 1**: Agent Account (administrative operations)
- **Account 2**: Claim Issuer (identity verification)

### Installation

```bash
# Install dependencies
npm install --save-dev hardhat @nomicfoundation/hardhat-toolbox
npm install @openzeppelin/contracts-upgradeable
npm install @erc3643/token @onchain-id/solidity

# Compile contracts
npx hardhat compile
```

### Deployment Configuration

**hardhat.config.ts**:

```typescript
import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-ignition";

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.28",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  networks: {
    localhost: {
      url: "http://127.0.0.1:8545",
    },
    sepolia: {
      url: process.env.SEPOLIA_RPC_URL,
      accounts: [process.env.PRIVATE_KEY],
    },
  },
};

export default config;
```

### Deployment Phases

#### Phase 1: Deploy ONCHAINID Identities

```typescript
// Deploy Identity contracts for each actor
const tokenOwnerIdentity = m.contract("Identity", [tokenOwner, false]);
const agentIdentity = m.contract("Identity", [agentAccount, false]);
const claimIssuerIdentity = m.contract("Identity", [claimIssuerAccount, false]);
```

**Purpose**: Create digital identities for system participants

#### Phase 2: Deploy ClaimIssuer

```typescript
const claimIssuer = m.contract("ClaimIssuer", [claimIssuerIdentity]);
```

**Purpose**: Deploy the entity that will verify and sign claims

#### Phase 3: Deploy T-REX Infrastructure

```typescript
const ctr = m.contract("ClaimTopicsRegistry");
const irs = m.contract("IdentityRegistryStorage");
const tir = m.contract("TrustedIssuersRegistry");
const mc = m.contract("ModularCompliance");

// Initialize each contract
m.call(ctr, "init");
m.call(irs, "init");
m.call(tir, "init");
m.call(mc, "init");
```

**Purpose**: Deploy supporting infrastructure for compliance and identity management

#### Phase 4: Deploy Identity Registry

```typescript
const ir = m.contract("IdentityRegistry");
m.call(ir, "init", [tir, ctr, irs]);
```

**Purpose**: Central registry linking all identity components

#### Phase 5: Deploy HeavyEquipmentRWA Token

```typescript
const token = m.contract("HeavyEquipmentRWA");
m.call(token, "init", [
  ir, // IdentityRegistry
  mc, // ModularCompliance
  tokenName, // "Heavy Equipment Token"
  tokenSymbol, // "HEQT"
  tokenDecimals, // 0 (NFT-like behavior)
  tokenOwnerIdentity, // Token's ONCHAINID
]);
```

**Purpose**: Deploy the main token with equipment functionality

#### Phase 6: Add Claim Topics

```typescript
// Define required verification types
m.call(ctr, "addClaimTopic", [1]); // KYC
m.call(ctr, "addClaimTopic", [2]); // AML
m.call(ctr, "addClaimTopic", [3]); // Accredited Investor
```

**Purpose**: Specify which claims investors must have

#### Phase 7: Add Trusted Issuers

```typescript
m.call(tir, "addTrustedIssuer", [
  claimIssuer,
  [1, 2, 3], // Can issue KYC, AML, and Accredited claims
]);
```

**Purpose**: Authorize the ClaimIssuer to verify investors

#### Phase 8: Bind Contracts

```typescript
// Link IdentityRegistry with its storage
m.call(irs, "bindIdentityRegistry", [ir]);

// Link Token with compliance
m.call(mc, "bindToken", [token]);
```

**Purpose**: Establish contract relationships

#### Phase 9: Configure Agents

```typescript
// Add agent to IdentityRegistry (can register identities)
m.call(ir, "addAgent", [agentAccount]);

// Add agent to IdentityRegistryStorage
m.call(irs, "addAgent", [agentAccount]);

// Add agent to Token (can manage equipment, mint tokens)
m.call(token, "addAgent", [agentAccount]);
```

**Purpose**: Grant administrative permissions

#### Phase 10: Register Identities

```typescript
// Register token owner
m.call(ir, "registerIdentity", [
  tokenOwner,
  tokenOwnerIdentity,
  840, // USA country code
]);

// Register agent
m.call(ir, "registerIdentity", [agentAccount, agentIdentity, 840]);
```

**Purpose**: Add actors to the identity system

#### Phase 11: Add Claims (Post-Deployment)

```typescript
// This must be done after deployment with proper signatures
// See Post-Deployment Configuration section
```

#### Phase 12: Unpause Token

```typescript
m.call(token, "unpause");
```

**Purpose**: Enable token transfers

### Deploy Command

```bash
# Local deployment
npx hardhat ignition deploy ignition/modules/HeavyEquipmentRWAModule.ts --network localhost

# Testnet deployment
npx hardhat ignition deploy ignition/modules/HeavyEquipmentRWAModule.ts --network sepolia

# With parameters
npx hardhat ignition deploy ignition/modules/HeavyEquipmentRWAModule.ts \
  --network sepolia \
  --parameters ignition/parameters.json
```

**parameters.json**:

```json
{
  "HeavyEquipmentRWAModule": {
    "tokenOwner": "0x...",
    "agentAccount": "0x...",
    "claimIssuerAccount": "0x...",
    "tokenName": "Heavy Equipment Token",
    "tokenSymbol": "HEQT",
    "tokenDecimals": 0,
    "defaultCountry": 840
  }
}
```

---

## Post-Deployment Configuration

### Step 1: Generate Claim Signatures

Claims must be signed by the ClaimIssuer's management key. Here's how:

```typescript
import { ethers } from "ethers";

async function generateClaimSignature(
  identityAddress: string,
  claimTopic: number,
  claimData: string,
  issuerPrivateKey: string
): Promise<string> {
  // Create message hash
  const dataHash = ethers.utils.solidityKeccak256(
    ["address", "uint256", "bytes"],
    [identityAddress, claimTopic, claimData]
  );

  // Sign with Ethereum Signed Message prefix
  const messageHash = ethers.utils.hashMessage(ethers.utils.arrayify(dataHash));

  // Sign with issuer's private key
  const signingKey = new ethers.utils.SigningKey(issuerPrivateKey);
  const signature = signingKey.signDigest(messageHash);

  return ethers.utils.joinSignature(signature);
}

// Example: Generate KYC claim signature
const kycSignature = await generateClaimSignature(
  tokenOwnerIdentity.address,
  1, // KYC topic
  ethers.utils.hexlify(ethers.utils.toUtf8Bytes("KYC Verified")),
  claimIssuerPrivateKey
);
```

### Step 2: Add Claims to Identities

```typescript
// Get identity contract instance
const identity = await ethers.getContractAt(
  "Identity",
  tokenOwnerIdentity.address
);

// Add KYC claim
await identity.addClaim(
  1, // topic: KYC
  1, // scheme: ECDSA
  claimIssuer.address, // issuer
  kycSignature, // signature
  ethers.utils.toUtf8Bytes("KYC Verified"), // data
  "" // uri (optional)
);

// Add AML claim
await identity.addClaim(
  2, // topic: AML
  1, // scheme: ECDSA
  claimIssuer.address,
  amlSignature,
  ethers.utils.toUtf8Bytes("AML Compliant"),
  ""
);

// Add Accredited Investor claim
await identity.addClaim(
  3, // topic: Accredited
  1, // scheme: ECDSA
  claimIssuer.address,
  accreditedSignature,
  ethers.utils.toUtf8Bytes("Accredited"),
  ""
);
```

### Step 3: Verify Identity Status

```typescript
const isVerified = await identityRegistry.isVerified(tokenOwner);
console.log("Token Owner Verified:", isVerified); // Should be true
```

### Step 4: Register First Equipment

```typescript
const equipmentParams = {
  equipmentType: "Excavator",
  manufacturer: "Caterpillar",
  model: "336F L",
  yearOfManufacture: 2023,
  serialNumber: "CAT336F2023001",
  registrationNumber: "REG-001",
  location: "New York, USA",
  purchasePrice: ethers.utils.parseUnits("250000", 0), // $250,000
  insurancePolicy: "INS-2024-001",
  ipfsDocumentHash: "QmX...", // IPFS hash of equipment documents
  hourlyRentalRate: ethers.utils.parseUnits("150", 0), // $150/hour
};

const tx = await token.connect(agent).registerEquipment(equipmentParams);
const receipt = await tx.wait();

// Extract equipment ID from event
const event = receipt.events?.find((e) => e.event === "EquipmentRegistered");
const equipmentId = event?.args?.equipmentId;

console.log("Equipment registered with ID:", equipmentId.toString());
```

### Step 5: Mint Tokens

```typescript
// Mint tokens representing equipment ownership
const tokensToMint = ethers.utils.parseUnits("100", 0); // 100 tokens

await token.connect(agent).mintTokens(tokenOwner, tokensToMint);

console.log("Tokens minted:", tokensToMint.toString());
```

---

## Testing & Verification

### Automated Testing Script

**test/HeavyEquipmentRWA.test.ts**:

```typescript
import { expect } from "chai";
import { ethers } from "hardhat";

describe("HeavyEquipmentRWA", function () {
  let token, ir, agent, owner;

  beforeEach(async function () {
    // Deploy and setup contracts
    // ... deployment code ...
  });

  describe("Equipment Registration", function () {
    it("Should register equipment with valid parameters", async function () {
      const params = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "336F L",
        yearOfManufacture: 2023,
        serialNumber: "CAT001",
        registrationNumber: "REG001",
        location: "NY, USA",
        purchasePrice: 250000,
        insurancePolicy: "INS001",
        ipfsDocumentHash: "Qm...",
        hourlyRentalRate: 150,
      };

      await expect(token.connect(agent).registerEquipment(params))
        .to.emit(token, "EquipmentRegistered")
        .withArgs(1, "CAT001", 250000);
    });

    it("Should reject equipment below minimum value", async function () {
      const params = { ...validParams, purchasePrice: 500000 };

      await expect(
        token.connect(agent).registerEquipment(params)
      ).to.be.revertedWithCustomError(token, "EquipmentValueBelowMinimum");
    });
  });

  describe("Token Minting", function () {
    it("Should mint tokens only to verified investors", async function () {
      await expect(token.connect(agent).mintTokens(owner.address, 100)).to.not
        .be.reverted;

      expect(await token.balanceOf(owner.address)).to.equal(100);
    });

    it("Should reject minting to unverified addresses", async function () {
      const unverified = (await ethers.getSigners())[5];

      await expect(
        token.connect(agent).mintTokens(unverified.address, 100)
      ).to.be.revertedWithCustomError(token, "InvestorNotVerified");
    });
  });

  describe("NAV Calculation", function () {
    it("Should calculate correct Net Asset Value", async function () {
      // Register equipment worth $250,000
      await token
        .connect(agent)
        .registerEquipment({ ...params, purchasePrice: 250000 });

      // Mint 100 tokens
      await token.connect(agent).mintTokens(owner.address, 100);

      // NAV = $250,000 / 100 = $2,500 per token
      expect(await token.getNetAssetValue()).to.equal(2500);
    });
  });
});
```

### Manual Verification Checklist

```bash
# 1. Check contract deployment
npx hardhat verify --network sepolia <TOKEN_ADDRESS>

# 2. Verify identity registration
npx hardhat console --network sepolia
> const ir = await ethers.getContractAt("IdentityRegistry", "0x...");
> await ir.contains("0x..."); // Should return true

# 3. Check verification status
> await ir.isVerified("0x..."); // Should return true

# 4. Verify token is unpaused
> const token = await ethers.getContractAt("HeavyEquipmentRWA", "0x...");
> await token.paused(); // Should return false

# 5. Check equipment registration
> const equipmentId = 1;
> const equipment = await token.getEquipmentInfo(equipmentId);
> console.log(equipment);

# 6. Verify token balance
> await token.balanceOf("0x..."); // Should show minted tokens

# 7. Check NAV
> await token.getNetAssetValue();
```

### Integration Tests

```typescript
describe("Full Integration", function () {
  it("Should complete full equipment tokenization flow", async function () {
    // 1. Register equipment
    const tx1 = await token.connect(agent).registerEquipment(params);
    await tx1.wait();

    // 2. Mint tokens
    const tx2 = await token.connect(agent).mintTokens(investor, 100);
    await tx2.wait();

    // 3. Transfer tokens
    const tx3 = await token.connect(investor).transfer(buyer, 50);
    await tx3.wait();

    // 4. Update equipment value
    const tx4 = await token
      .connect(agent)
      .updateEquipmentValue(1, 300000, "AppraiserXYZ", "QmNewHash");
    await tx4.wait();

    // 5. Record maintenance
    const tx5 = await token.connect(agent).recordMaintenance(
      1,
      "Routine service",
      5000,
      "ServiceCo",
      "QmServiceHash",
      Math.floor(Date.now() / 1000) + 90 * 24 * 60 * 60 // +90 days
    );
    await tx5.wait();

    // Verify final state
    expect(await token.balanceOf(investor)).to.equal(50);
    expect(await token.balanceOf(buyer)).to.equal(50);
    const equipment = await token.getEquipmentInfo(1);
    expect(equipment.currentValue).to.equal(300000);
  });
});
```

---

## Common Issues & Troubleshooting

### Issue 1: "InvestorNotVerified" Error

**Symptoms**: Cannot mint tokens or transfer to an address

**Causes**:

- Identity not registered in IdentityRegistry
- Missing claims on the identity
- Claims not signed by trusted issuer
- Claim signature invalid

**Solutions**:

```typescript
// Check if identity is registered
const hasIdentity = await ir.contains(userAddress);
if (!hasIdentity) {
  await ir.connect(agent).registerIdentity(userAddress, identityContract, 840);
}

// Check if verified
const isVerified = await ir.isVerified(userAddress);
if (!isVerified) {
  // Add missing claims to the identity
  await userIdentity.addClaim(1, 1, claimIssuer, kycSignature, data, "");
}
```

### Issue 2: "Pausable: paused" Error

**Symptoms**: All transfers fail

**Cause**: Token contract is paused

**Solution**:

```typescript
await token.connect(agent).unpause();
```

### Issue 3: "AgentRole: caller does not have the Agent role"

**Symptoms**: Cannot call agent-only functions

**Cause**: Caller is not added as an agent

**Solution**:

```typescript
await token.connect(owner).addAgent(agentAddress);
await ir.connect(owner).addAgent(agentAddress);
```

### Issue 4: Equipment Registration Fails

**Symptoms**: `registerEquipment()` reverts

**Common Causes & Solutions**:

```typescript
// EquipmentValueBelowMinimum
// Solution: Ensure purchasePrice >= minimumEquipmentValue
const minValue = await token.minimumEquipmentValue();
console.log("Minimum value:", minValue.toString());

// SerialNumberAlreadyRegistered
// Solution: Use unique serial number
const existingId = await token.getEquipmentIdBySerial("CAT001");
if (existingId > 0) {
  console.log("Serial number already used for equipment ID:", existingId);
}

// InvalidYear
// Solution: Year must be between 1900 and current year
const currentYear = new Date().getFullYear();
params.yearOfManufacture = currentYear;
```

### Issue 5: Claims Not Validating

**Symptoms**: `isVerified()` returns false despite adding claims

**Debug Steps**:

```typescript
// 1. Check if claim exists
const identity = await ethers.getContractAt("Identity", identityAddress);
const claimId = ethers.utils.solidityKeccak256(
  ["address", "uint256"],
  [claimIssuer.address, 1] // topic 1 = KYC
);
const claim = await identity.getClaim(claimId);
console.log("Claim:", claim);

// 2. Verify claim signature
const isValid = await claimIssuer.isClaimValid(
  identity.address,
  1,
  claim.signature,
  claim.data
);
console.log("Claim valid:", isValid);

// 3. Check if issuer is trusted
const isTrusted = await tir.isTrustedIssuer(claimIssuer.address);
console.log("Issuer trusted:", isTrusted);

// 4. Check if issuer has correct claim topic
const hasPermission = await tir.hasClaimTopic(claimIssuer.address, 1);
console.log("Issuer can issue topic 1:", hasPermission);
```

### Issue 6: Gas Estimation Failed

**Symptoms**: Transactions fail with "cannot estimate gas"

**Causes**:

- Transaction will revert
- Insufficient token balance
- Incorrect function parameters

**Debug**:

```typescript
// Use try-catch to see actual revert reason
try {
  await token.connect(agent).registerEquipment(params);
} catch (error) {
  console.error("Revert reason:", error.reason);
  console.error("Full error:", error);
}

// Or use callStatic to simulate
try {
  await token.connect(agent).callStatic.registerEquipment(params);
} catch (error) {
  console.error("Would revert with:", error.message);
}
```

---

## Security Considerations

### Access Control

**Critical Roles**:

1. **Owner**

   - Can add/remove agents
   - Can set critical registry addresses
   - Can modify token metadata
   - **Risk**: Centralization point

2. **Agent**

   - Can register equipment
   - Can mint/burn tokens
   - Can freeze addresses
   - **Risk**: Requires trusted operators

3. **Claim Issuer**
   - Can verify investor identities
   - Issues KYC/AML claims
   - **Risk**: Must secure private keys

**Best Practices**:

```solidity
// Use multi-sig for owner
// Recommended: Gnosis Safe with 3/5 threshold

// Rotate agent keys regularly
// Recommended: Every 90 days

// Limit agent permissions
// Recommended: Separate agents for different functions
```

### Identity Management

**Vulnerabilities**:

1. **Claim Signature Forgery**

   - **Mitigation**: Verify signatures on-chain
   - **Implementation**: Use ECDSA with Ethereum Signed Message prefix

2. **Claim Revocation**

   - **Issue**: No built-in revocation mechanism
   - **Mitigation**: Implement time-bound claims or off-chain revocation list

3. **Identity Theft**
   - **Mitigation**: Recovery mechanism with `recoveryAddress()`
   - **Requirement**: Proof of ownership via new wallet's management key

### Token Security

**Potential Issues**:

1. **Front-Running**

   - **Risk**: Equipment valuation updates can be front-run
   - **Mitigation**: Use commit-reveal scheme for sensitive updates

2. **Reentrancy**

   - **Risk**: External calls in transfer functions
   - **Mitigation**: Follows checks-effects-interactions pattern

3. **Integer Overflow/Underflow**
   - **Mitigation**: Solidity 0.8+ has built-in overflow protection

### Equipment Data Integrity

**Concerns**:

1. **Off-chain Data Dependency**

   - **Risk**: IPFS hashes reference off-chain data
   - **Mitigation**: Pin data on multiple IPFS nodes, use Filecoin for persistence

2. **Fraudulent Equipment Registration**

   - **Risk**: Agent registers non-existent equipment
   - **Mitigation**:
     - Multi-sig approval for high-value equipment
     - On-chain verification workflows
     - Regular audits

3. **Valuation Manipulation**
   - **Risk**: Inflated equipment values
   - **Mitigation**:
     - Require multiple independent appraisals
     - Time-lock for valuation updates
     - Implement maximum deviation limits
