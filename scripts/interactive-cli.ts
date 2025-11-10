import { network } from "hardhat";
import { formatEther, parseEther, keccak256, encodePacked, encodeAbiParameters, parseAbiParameters } from "viem";

// Enhanced ANSI color codes for better UX
const colors = {
  reset: "\x1b[0m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  magenta: "\x1b[35m",
  cyan: "\x1b[36m",
  white: "\x1b[37m",
  brightRed: "\x1b[91m",
  brightGreen: "\x1b[92m",
  brightYellow: "\x1b[93m",
  brightBlue: "\x1b[94m",
  brightMagenta: "\x1b[95m",
  brightCyan: "\x1b[96m",
  bold: "\x1b[1m",
  underline: "\x1b[4m",
  bgBlack: "\x1b[40m",
  bgRed: "\x1b[41m",
  bgGreen: "\x1b[42m",
  bgYellow: "\x1b[43m",
  bgBlue: "\x1b[44m",
  bgMagenta: "\x1b[45m",
  bgCyan: "\x1b[46m",
  bgWhite: "\x1b[47m",
};

// Type definitions
type EquipmentParams = {
  equipmentType: string;
  manufacturer: string;
  model: string;
  yearOfManufacture: number;
  serialNumber: string;
  registrationNumber: string;
  location: string;
  purchasePrice: bigint;
  insurancePolicy: string;
  ipfsDocumentHash: string;
  hourlyRentalRate: bigint;
};

class HeavyEquipmentRWA_CLI {
  private viem: any = null;
  private publicClient: any = null;
  private testClient: any = null;
  private walletClients: any[] = [];
  private owners: any[] = [];
  private investors: any[] = [];
  private agents: any[] = [];
  private claimIssuers: any[] = [];

  // Contract instances
  heavyEquipmentRWA: any = null;
  identityRegistry: any = null;
  claimTopicsRegistry: any = null;
  trustedIssuersRegistry: any = null;
  identityRegistryStorage: any = null;

  // Track investor identities
  investorIdentities: any[] = [null, null, null]; // For 3 investors
  claimIssuerIdentity: any = null; // For claim issuer

  /**
   * Helper function to format detailed transaction summaries with clean styling
   */
  async displayTransactionSummary(hash: string, operation: string, additionalDetails: Record<string, any> = {}) {
    const receipt = await this.publicClient.waitForTransactionReceipt({ hash });
    
    // Clean box with consistent styling
    console.log(`\n${colors.cyan}┌──────────────────────────────────────────────────────────────────────────────┐${colors.reset}`);
    console.log(`${colors.cyan}│${colors.bold}                           TRANSACTION SUMMARY                                ${colors.cyan}│${colors.reset}`);
    console.log(`${colors.cyan}├──────────────────────────────────────────────────────────────────────────────┤${colors.reset}`);
    console.log(`${colors.cyan}│${colors.reset} Operation: ${colors.green}${operation}${colors.reset} ${' '.repeat(Math.max(0, 51 - operation.length))}${colors.cyan}│${colors.reset}`);
    console.log(`${colors.cyan}│${colors.reset} Tx Hash:   ${colors.yellow}${hash}${colors.reset} ${' '.repeat(Math.max(0, 51 - hash.length))}${colors.cyan}│${colors.reset}`);
    
    const statusText = receipt.status === 'success' ? 'SUCCESS' : 'FAILED';
    const statusColor = receipt.status === 'success' ? colors.green : colors.red;
    console.log(`${colors.cyan}│${colors.reset} Status:    ${statusColor}${statusText}${colors.reset} ${' '.repeat(Math.max(0, 49 - statusText.length))}${colors.cyan}│${colors.reset}`);
    
    console.log(`${colors.cyan}│${colors.reset} Block:     ${colors.magenta}${receipt.blockNumber}${colors.reset} ${' '.repeat(50)}${colors.cyan}│${colors.reset}`);
    console.log(`${colors.cyan}│${colors.reset} Gas Used:  ${colors.blue}${receipt.gasUsed}${colors.reset} ${' '.repeat(50)}${colors.cyan}│${colors.reset}`);
    console.log(`${colors.cyan}│${colors.reset} Gas Price: ${colors.white}${receipt.effectiveGasPrice ? formatEther(receipt.effectiveGasPrice) + ' ETH' : 'N/A'}${colors.reset} ${' '.repeat(Math.max(0, 49 - (receipt.effectiveGasPrice ? formatEther(receipt.effectiveGasPrice) + ' ETH' : 'N/A').length))}${colors.cyan}│${colors.reset}`);
    
    // Add any additional details provided with color coding
    for (const [key, value] of Object.entries(additionalDetails)) {
      const displayValue = typeof value === 'bigint' ? formatEther(value) + ' ETH' : String(value);
      let valueColor = colors.white;
      
      // Apply different colors based on the key
      if (key.toLowerCase().includes('address') || key.toLowerCase().includes('hash')) {
        valueColor = colors.green;
      } else if (key.toLowerCase().includes('value') || key.toLowerCase().includes('amount') || key.toLowerCase().includes('price') || key.toLowerCase().includes('cost')) {
        valueColor = colors.yellow;
      } else if (key.toLowerCase().includes('topic') || key.toLowerCase().includes('index')) {
        valueColor = colors.cyan;
      }
      
      console.log(`${colors.cyan}│${colors.reset} ${key}: ${valueColor}${displayValue}${colors.reset} ${' '.repeat(Math.max(0, 58 - key.length - displayValue.length))}${colors.cyan}│${colors.reset}`);
    }
    
    console.log(`${colors.cyan}└──────────────────────────────────────────────────────────────────────────────┘${colors.reset}`);
  }

  async initialize() {
    console.log(`${colors.cyan}${colors.bold}=== Heavy Equipment RWA Tokenization Platform CLI ===${colors.reset}`);
    console.log("Initializing Hardhat network with viem...\n");

    // Connect to network and get viem helpers
    const connection = await network.connect();
    this.viem = connection.viem;

    this.publicClient = await this.viem.getPublicClient();
    this.testClient = await this.viem.getTestClient();
    this.walletClients = await this.viem.getWalletClients();

    // Assign wallet clients to roles
    this.owners = [this.walletClients[0]];
    this.agents = [this.walletClients[1]];
    this.claimIssuers = [this.walletClients[2]];
    this.investors = [this.walletClients[3], this.walletClients[4], this.walletClients[5]];

    console.log(`${colors.green}Network initialized successfully${colors.reset}`);
    console.log(`${colors.yellow}Available accounts:${colors.reset}`);
    console.log(`  Owner: ${this.owners[0].account.address}`);
    console.log(`  Agent: ${this.agents[0].account.address}`);
    console.log(`  Claim Issuer: ${this.claimIssuers[0].account.address}`);
    console.log(`  Investors: ${this.investors[0].account.address}, ${this.investors[1].account.address}, ${this.investors[2].account.address}\n`);
  }

  async deployContracts() {
    console.log(`${colors.cyan}${colors.bold}=== Deploying Contracts ===${colors.reset}\n`);

    // Deploy Identity Registry Storage
    this.identityRegistryStorage = await this.viem.deployContract("IdentityRegistryStorage", [], {
      client: { wallet: this.owners[0] }
    });
    
    // Show deployment transaction summary
    console.log(`${colors.green}IdentityRegistryStorage deployed:${colors.reset} ${this.identityRegistryStorage.address}`);
    console.log(`${colors.yellow}Deployment transaction details coming from Hardhat deployment process${colors.reset}`);

    await this.identityRegistryStorage.write.init();
    console.log(`${colors.green}IdentityRegistryStorage initialized${colors.reset}`);

    // Deploy Claim Topics Registry
    this.claimTopicsRegistry = await this.viem.deployContract("ClaimTopicsRegistry", [], {
      client: { wallet: this.owners[0] }
    });
    console.log(`${colors.green}ClaimTopicsRegistry deployed:${colors.reset} ${this.claimTopicsRegistry.address}`);
    
    await this.claimTopicsRegistry.write.init();
    console.log(`${colors.green}ClaimTopicsRegistry initialized${colors.reset}`);

    // Deploy Trusted Issuers Registry
    this.trustedIssuersRegistry = await this.viem.deployContract("TrustedIssuersRegistry", [], {
      client: { wallet: this.owners[0] }
    });
    console.log(`${colors.green}TrustedIssuersRegistry deployed:${colors.reset} ${this.trustedIssuersRegistry.address}`);
    
    await this.trustedIssuersRegistry.write.init();
    console.log(`${colors.green}TrustedIssuersRegistry initialized${colors.reset}`);

    // Deploy compliance contract
    const compliance = await this.viem.deployContract("ModularCompliance", [], {
      client: { wallet: this.owners[0] }
    });
    console.log(`${colors.green}ModularCompliance deployed:${colors.reset} ${compliance.address}`);
    
    await compliance.write.init();
    console.log(`${colors.green}ModularCompliance initialized${colors.reset}`);

    // Deploy HeavyEquipmentRWA Token first
    this.heavyEquipmentRWA = await this.viem.deployContract("HeavyEquipmentRWA", [], {
      client: { wallet: this.owners[0] }
    });
    console.log(`${colors.green}HeavyEquipmentRWA deployed:${colors.reset} ${this.heavyEquipmentRWA.address}`);

    // Deploy Identity Registry
    this.identityRegistry = await this.viem.deployContract("IdentityRegistry", [], {
      client: { wallet: this.owners[0] }
    });
    console.log(`${colors.green}IdentityRegistry deployed:${colors.reset} ${this.identityRegistry.address}`);

    // Initialize Identity Registry with parameters
    const initTxHash = await this.identityRegistry.write.init([
      this.trustedIssuersRegistry.address,
      this.claimTopicsRegistry.address,
      this.identityRegistryStorage.address
    ], {
      account: this.owners[0].account
    });
    
    await this.displayTransactionSummary(initTxHash, "IDENTITY REGISTRY INIT", {
      "Registry Address": this.identityRegistry.address,
      "Trusted Issuers": this.trustedIssuersRegistry.address,
      "Claim Topics": this.claimTopicsRegistry.address,
      "Storage": this.identityRegistryStorage.address
    });

    // Initialize the token
    const tokenInitTxHash = await this.heavyEquipmentRWA.write.init([
      this.identityRegistry.address,
      compliance.address,
      "Heavy Equipment Token",
      "HET",
      18,
      this.owners[0].account.address
    ], {
      account: this.owners[0].account
    });
    
    await this.displayTransactionSummary(tokenInitTxHash, "TOKEN CONTRACT INIT", {
      "Token Name": "Heavy Equipment Token",
      "Symbol": "HET",
      "Decimals": "18",
      "Owner": this.owners[0].account.address
    });

    // Bind compliance to token
    const bindTxHash = await compliance.write.bindToken([this.heavyEquipmentRWA.address], {
      account: this.owners[0].account
    });
    
    await this.displayTransactionSummary(bindTxHash, "COMPLIANCE BIND", {
      "Token Contract": this.heavyEquipmentRWA.address,
      "Compliance Contract": compliance.address
    });

    console.log(`${colors.yellow}Note: Compliance contract needs to be set separately${colors.reset}\n`);
  }

  async setupIdentityRegistry() {
    console.log(`${colors.cyan}${colors.bold}=== Setting up Identity Registry ===${colors.reset}\n`);

    if (!this.identityRegistry) {
      console.error(`${colors.red}Identity Registry not deployed yet!${colors.reset}`);
      return;
    }

    // Add agents to Identity Registry
    await this.identityRegistry.write.addAgent([this.owners[0].account.address], {
      account: this.owners[0].account
    });
    await this.identityRegistry.write.addAgent([this.agents[0].account.address], {
      account: this.owners[0].account
    });
    console.log(`${colors.green}Agents added to Identity Registry${colors.reset}`);

    // Setup Identity Registry Storage
    await this.identityRegistryStorage?.write.bindIdentityRegistry([this.identityRegistry.address], {
      account: this.owners[0].account
    });
    console.log(`${colors.green}Identity Registry bound to Storage${colors.reset}`);

    // Add claim topics
    await this.claimTopicsRegistry?.write.addClaimTopic([1n], {
      account: this.owners[0].account
    });
    await this.claimTopicsRegistry?.write.addClaimTopic([2n], {
      account: this.owners[0].account
    });
    await this.claimTopicsRegistry?.write.addClaimTopic([3n], {
      account: this.owners[0].account
    });
    console.log(`${colors.green}Claim topics added: KYC(1), AML(2), Accredited(3)${colors.reset}`);

    // Deploy identity for claim issuer
    this.claimIssuerIdentity = await this.deployIdentity(this.claimIssuers[0].account.address, false);
    
    // Add trusted claim issuer
    await this.trustedIssuersRegistry?.write.addTrustedIssuer([this.claimIssuerIdentity.address, [1n, 2n, 3n]], {
      account: this.owners[0].account
    });
    console.log(`${colors.green}Trusted claim issuer added${colors.reset}`);

    // Add CLAIM_SIGNER key (purpose 3) to the claim issuer's identity
    const claimIssuerKey = keccak256(encodePacked(['address'], [this.claimIssuers[0].account.address]));
    await this.claimIssuerIdentity.write.addKey([
      claimIssuerKey,
      3n, // CLAIM purpose
      1n  // ECDSA key type
    ], {
      account: this.claimIssuers[0].account
    });
    console.log(`${colors.green}Claim signer key added to claim issuer identity${colors.reset}`);

    // Add agents to the token contract (owner and agent)
    await this.heavyEquipmentRWA?.write.addAgent([this.owners[0].account.address], {
      account: this.owners[0].account
    });
    await this.heavyEquipmentRWA?.write.addAgent([this.agents[0].account.address], {
      account: this.owners[0].account
    });
    console.log(`${colors.green}Agents added to token contract${colors.reset}`);

    // Unpause the token contract (it starts paused by default)
    await this.heavyEquipmentRWA?.write.unpause([], {
      account: this.owners[0].account
    });
    console.log(`${colors.green}Token contract unpaused${colors.reset}`);
  }

  async deployIdentity(walletAddress: string, isLibrary: boolean) {
    let deployerClient;
    if (walletAddress === this.owners[0].account.address) {
      deployerClient = this.owners[0];
    } else if (walletAddress === this.agents[0].account.address) {
      deployerClient = this.agents[0];
    } else if (walletAddress === this.claimIssuers[0].account.address) {
      deployerClient = this.claimIssuers[0];
    } else {
      deployerClient = this.investors.find(client => client.account.address === walletAddress) || this.owners[0];
    }
    
    const identity = await this.viem.deployContract("Identity", [walletAddress, isLibrary], {
      client: { wallet: deployerClient }
    });
    console.log(`${colors.green}Identity deployed for:${colors.reset} ${walletAddress}`);
    return identity;
  }

  async registerInvestor(investorIndex: number) {
    console.log(`${colors.cyan}${colors.bold}=== Registering Investor ${investorIndex + 1} ===${colors.reset}\n`);

    if (!this.identityRegistry) {
      console.error(`${colors.red}Identity Registry not deployed yet!${colors.reset}`);
      return;
    }

    const investorClient = this.investors[investorIndex];
    const investorAddress = investorClient.account.address;

    // Deploy Identity for investor
    const investorIdentity = await this.deployIdentity(investorAddress, false);

    // Store the investor identity for later use
    this.investorIdentities[investorIndex] = investorIdentity;

    // Register investor in Identity Registry
    const hash = await this.identityRegistry.write.registerIdentity([
      investorAddress,
      investorIdentity.address,
      0
    ], {
      account: this.owners[0].account
    });

    await this.displayTransactionSummary(hash, "INVESTOR REGISTRATION", {
      "Investor": investorAddress,
      "Identity Contract": investorIdentity.address,
      "Investor Index": investorIndex + 1
    });

    console.log(`${colors.green}Investor ${investorIndex + 1} registered with address:${colors.reset} ${investorAddress}`);
  }

  async issueClaimsToInvestor(investorIndex: number) {
    console.log(`${colors.cyan}${colors.bold}=== Issuing Claims to Investor ${investorIndex + 1} ===${colors.reset}\n`);

    const investorClient = this.investors[investorIndex];
    const investorAddress = investorClient.account.address;

    // Get investor's identity
    const investorIdentity = this.investorIdentities[investorIndex];
    if (!investorIdentity) {
      console.error(`${colors.red}Investor identity not found! Please register investor first.${colors.reset}`);
      return;
    }

    if (!this.claimIssuerIdentity) {
      console.error(`${colors.red}Claim issuer identity not set up! Please run setup Identity Registry first.${colors.reset}`);
      return;
    }

    try {
      // Create claims with proper signatures
      const claims = [
        { topic: 1n, data: "KYC verified" },
        { topic: 2n, data: "AML verified" },
        { topic: 3n, data: "Accredited Investor verified" }
      ];

      for (const claim of claims) {
        // Encode claim data properly
        const claimData = "0x" + Buffer.from(claim.data).toString('hex').padEnd(64, "0");
        
        // Create the claim hash that needs to be signed
        // Hash of: investorIdentity.address + topic + data
        const claimHash = keccak256(
          encodeAbiParameters(
            parseAbiParameters('address, uint256, bytes'),
            [investorIdentity.address as `0x${string}`, claim.topic, claimData as `0x${string}`]
          )
        );

        // Sign the claim hash with the claim issuer's private key
        const signature = await this.claimIssuers[0].signMessage({
          message: { raw: claimHash }
        });

        // Add the claim to the investor's identity - called by claim issuer who has CLAIM key
        const claimIssuerHash = await this.claimIssuerIdentity.write.addClaim([
          claim.topic,
          1n, // ECDSA scheme
          this.claimIssuerIdentity.address,
          signature,
          claimData,
          ""
        ], {
          account: this.claimIssuers[0].account
        });

        await this.displayTransactionSummary(claimIssuerHash, "CLAIM ISSUER ADD CLAIM", {
          "Claim Topic": Number(claim.topic),
          "Investor Identity": investorIdentity.address,
          "Claim Data": claim.data
        });

        // Now add the claim to investor's identity via the investor
        const investorHash = await investorIdentity.write.addClaim([
          claim.topic,
          1n, // ECDSA scheme
          this.claimIssuerIdentity.address,
          signature,
          claimData,
          ""
        ], {
          account: investorClient.account
        });

        await this.displayTransactionSummary(investorHash, "INVESTOR CLAIM ADD", {
          "Investor": investorClient.account.address,
          "Claim Topic": Number(claim.topic),
          "Claim Data": claim.data
        });
      }

      console.log(`${colors.green}Claims issued to investor ${investorIndex + 1}:${colors.reset}`);
      console.log(`  - KYC verified`);
      console.log(`  - AML verified`);
      console.log(`  - Accredited Investor verified`);
    } catch (error) {
      console.error(`${colors.red}Error issuing claims: ${error}${colors.reset}`);
    }
  }

  async registerEquipment() {
    console.log(`${colors.cyan}${colors.bold}=== Registering New Equipment ===${colors.reset}\n`);

    if (!this.heavyEquipmentRWA) {
      console.error(`${colors.red}HeavyEquipmentRWA contract not deployed yet!${colors.reset}`);
      return;
    }

    console.log(`${colors.yellow}Using demo data for equipment registration...${colors.reset}`);

    const params: EquipmentParams = {
      equipmentType: "Excavator",
      manufacturer: "Caterpillar",
      model: "CAT 320",
      yearOfManufacture: 2023,
      serialNumber: "CAT320-2023-001",
      registrationNumber: "EXC-2023-001",
      location: "Construction Site A",
      purchasePrice: parseEther("100"),
      insurancePolicy: "INS-001-2023",
      ipfsDocumentHash: "QmTest123",
      hourlyRentalRate: parseEther("0.5")
    };

    const hash = await this.heavyEquipmentRWA.write.registerEquipment([params], {
      account: this.agents[0].account
    });

    await this.displayTransactionSummary(hash, "EQUIPMENT REGISTRATION", {
      "Type": params.equipmentType,
      "Manufacturer": params.manufacturer,
      "Model": params.model,
      "Serial No.": params.serialNumber,
      "Purchase Price": `${formatEther(params.purchasePrice)} ETH`
    });

    const equipmentCounter = await this.heavyEquipmentRWA.read.equipmentCounter();
    console.log(`${colors.green}Equipment registered successfully!${colors.reset}`);
    console.log(`${colors.yellow}Equipment ID: ${Number(equipmentCounter)}${colors.reset}`);

    return Number(equipmentCounter);
  }

  async updateEquipmentValue(equipmentId: number) {
    console.log(`${colors.cyan}${colors.bold}=== Updating Equipment Value ===${colors.reset}\n`);

    if (!this.heavyEquipmentRWA) {
      console.error(`${colors.red}HeavyEquipmentRWA contract not deployed yet!${colors.reset}`);
      return;
    }

    const newValue = parseEther("120");
    const appraiser = "Professional Appraiser Inc.";
    const ipfsHash = "QmAppraisal456";

    // Get the previous value before the update
    let previousValue = "Unknown";
    try {
      const equipmentInfo = await this.heavyEquipmentRWA.read.getEquipmentInfo([BigInt(equipmentId)]);
      if (equipmentInfo && equipmentInfo.length > 9) {
        const currentValue = equipmentInfo[9]; // current value from equipment info
        previousValue = `${formatEther(currentValue)} ETH`;
      }
    } catch (error) {
      console.log(`${colors.yellow}Warning: Could not fetch previous equipment value${colors.reset}`);
    }

    const hash = await this.heavyEquipmentRWA.write.updateEquipmentValue([
      BigInt(equipmentId),
      newValue,
      appraiser,
      ipfsHash
    ], {
      account: this.agents[0].account
    });

    await this.displayTransactionSummary(hash, "EQUIPMENT VALUATION", {
      "Equipment ID": equipmentId,
      "Previous Value": previousValue,
      "New Value": `${formatEther(newValue)} ETH`,
      "Appraiser": appraiser,
      "IPFS Hash": ipfsHash
    });

    console.log(`${colors.green}Equipment value updated successfully!${colors.reset}`);
  }

  async recordMaintenance(equipmentId: number) {
    console.log(`${colors.cyan}${colors.bold}=== Recording Maintenance ===${colors.reset}\n`);

    if (!this.heavyEquipmentRWA) {
      console.error(`${colors.red}HeavyEquipmentRWA contract not deployed yet!${colors.reset}`);
      return;
    }

    const description = "Regular maintenance and oil change";
    const cost = parseEther("2");
    const performedBy = "ABC Service Co.";
    const ipfsHash = "QmMaintenance789";
    const nextMaintenanceDate = BigInt(Math.floor(Date.now() / 1000) + 7776000);

    const hash = await this.heavyEquipmentRWA.write.recordMaintenance([
      BigInt(equipmentId),
      description,
      cost,
      performedBy,
      ipfsHash,
      nextMaintenanceDate
    ], {
      account: this.agents[0].account
    });

    await this.displayTransactionSummary(hash, "MAINTENANCE RECORD", {
      "Equipment ID": equipmentId,
      "Description": description,
      "Cost": `${formatEther(cost)} ETH`,
      "Performed By": performedBy,
      "Next Maint. Date": new Date(Number(nextMaintenanceDate) * 1000).toISOString(),
      "IPFS Hash": ipfsHash
    });

    console.log(`${colors.green}Maintenance recorded successfully!${colors.reset}`);
  }

  async mintTokens() {
    console.log(`${colors.cyan}${colors.bold}=== Minting Tokens ===${colors.reset}\n`);

    if (!this.heavyEquipmentRWA) {
      console.error(`${colors.red}HeavyEquipmentRWA contract not deployed yet!${colors.reset}`);
      return;
    }

    const investorIndex = 0;
    const investorAddress = this.investors[investorIndex].account.address;
    const amount = parseEther("1000");

    const hash = await this.heavyEquipmentRWA.write.mintTokens([investorAddress, amount], {
      account: this.agents[0].account
    });

    await this.displayTransactionSummary(hash, "TOKEN MINT", {
      "To": investorAddress,
      "Amount": `${formatEther(amount)} tokens`,
      "Total Supply Before": formatEther(await this.heavyEquipmentRWA.read.totalSupply())
    });
    
    console.log(`${colors.green}Tokens minted to investor ${investorIndex + 1} successfully!${colors.reset}`);
    console.log(`${colors.yellow}New Total Supply: ${formatEther(await this.heavyEquipmentRWA.read.totalSupply())} tokens${colors.reset}`);
  }

  async burnTokens() {
    console.log(`${colors.cyan}${colors.bold}=== Burning Tokens ===${colors.reset}\n`);

    if (!this.heavyEquipmentRWA) {
      console.error(`${colors.red}HeavyEquipmentRWA contract not deployed yet!${colors.reset}`);
      return;
    }

    const investorIndex = parseInt(await this.getInput("Investor index (0-2): "));
    const investorAddress = this.investors[investorIndex].account.address;
    const amount = parseEther(await this.getInput("Amount to burn: "));

    const hash = await this.heavyEquipmentRWA.write.burnTokens([investorAddress, amount], {
      account: this.agents[0].account
    });

    await this.displayTransactionSummary(hash, "TOKEN BURN", {
      "From": investorAddress,
      "Amount": `${formatEther(amount)} tokens`,
      "Total Supply Before": formatEther(await this.heavyEquipmentRWA.read.totalSupply())
    });
    
    console.log(`${colors.green}Tokens burned from investor ${investorIndex + 1} successfully!${colors.reset}`);
    console.log(`${colors.yellow}New Total Supply: ${formatEther(await this.heavyEquipmentRWA.read.totalSupply())} tokens${colors.reset}`);
  }

  async transferTokens() {
    console.log(`${colors.cyan}${colors.bold}=== Transferring Tokens ===${colors.reset}\n`);

    if (!this.heavyEquipmentRWA) {
      console.error(`${colors.red}HeavyEquipmentRWA contract not deployed yet!${colors.reset}`);
      return;
    }

    const fromIndex = 0;
    const toIndex = 1;
    const toAddress = this.investors[toIndex].account.address;
    const amount = parseEther("100");

    const hash = await this.heavyEquipmentRWA.write.transfer([toAddress, amount], {
      account: this.investors[fromIndex].account
    });

    await this.displayTransactionSummary(hash, "TOKEN TRANSFER", {
      "From": this.investors[fromIndex].account.address,
      "To": toAddress,
      "Amount": `${formatEther(amount)} tokens`,
      "From Bal. Before": formatEther(await this.heavyEquipmentRWA.read.balanceOf([this.investors[fromIndex].account.address])),
      "To Bal. Before": formatEther(await this.heavyEquipmentRWA.read.balanceOf([toAddress]))
    });
    
    // Show updated balances
    console.log(`\n${colors.green}Tokens transferred from investor ${fromIndex + 1} to investor ${toIndex + 1} successfully!${colors.reset}`);
    console.log(`${colors.yellow}New Balances:${colors.reset}`);
    console.log(`  Investor ${fromIndex + 1}: ${formatEther(await this.heavyEquipmentRWA.read.balanceOf([this.investors[fromIndex].account.address]))} tokens`);
    console.log(`  Investor ${toIndex + 1}: ${formatEther(await this.heavyEquipmentRWA.read.balanceOf([toAddress]))} tokens`);
  }

  async checkEquipmentInfo(equipmentId: number) {
    console.log(`${colors.cyan}${colors.bold}=== Equipment Information ===${colors.reset}\n`);

    if (!this.heavyEquipmentRWA) {
      console.error(`${colors.red}HeavyEquipmentRWA contract not deployed yet!${colors.reset}`);
      return;
    }

    try {
      const equipment = await this.heavyEquipmentRWA.read.getEquipmentInfo([BigInt(equipmentId)]);

      console.log(`${colors.yellow}Equipment ID: ${Number(equipment[0])}${colors.reset}`);
      console.log(`${colors.yellow}Type: ${equipment[1]}${colors.reset}`);
      console.log(`${colors.yellow}Manufacturer: ${equipment[2]}${colors.reset}`);
      console.log(`${colors.yellow}Model: ${equipment[3]}${colors.reset}`);
      console.log(`${colors.yellow}Year of Manufacture: ${Number(equipment[4])}${colors.reset}`);
      console.log(`${colors.yellow}Serial Number: ${equipment[5]}${colors.reset}`);
      console.log(`${colors.yellow}Registration: ${equipment[6]}${colors.reset}`);
      console.log(`${colors.yellow}Location: ${equipment[7]}${colors.reset}`);
      console.log(`${colors.yellow}Purchase Price: ${formatEther(equipment[8])} ETH${colors.reset}`);
      console.log(`${colors.yellow}Current Value: ${formatEther(equipment[9])} ETH${colors.reset}`);
      console.log(`${colors.yellow}Status: ${equipment[10] ? 'Active' : 'Inactive'}, ${equipment[11] ? 'Operational' : 'Not Operational'}${colors.reset}`);
      console.log(`${colors.yellow}Last Maintenance: ${new Date(Number(equipment[12]) * 1000).toISOString()}${colors.reset}`);
      console.log(`${colors.yellow}Next Maintenance: ${new Date(Number(equipment[13]) * 1000).toISOString()}${colors.reset}`);
      console.log(`${colors.yellow}Insurance: ${equipment[14]}${colors.reset}`);
      console.log(`${colors.yellow}IPFS Hash: ${equipment[15]}${colors.reset}`);
      console.log(`${colors.yellow}Registration Date: ${new Date(Number(equipment[16]) * 1000).toISOString()}${colors.reset}`);
      console.log(`${colors.yellow}Hourly Rate: ${formatEther(equipment[17])} ETH${colors.reset}`);
    } catch (error) {
      console.error(`${colors.red}Error fetching equipment info: ${error}${colors.reset}`);
    }
  }

  async checkInvestorBalance(investorIndex: number) {
    console.log(`${colors.cyan}${colors.bold}=== Investor Balance ===${colors.reset}\n`);

    if (!this.heavyEquipmentRWA) {
      console.error(`${colors.red}HeavyEquipmentRWA contract not deployed yet!${colors.reset}`);
      return;
    }

    const investorAddress = this.investors[investorIndex].account.address;
    try {
      const balance = await this.heavyEquipmentRWA.read.balanceOf([investorAddress]);
      const symbol = await this.heavyEquipmentRWA.read.symbol();
      const name = await this.heavyEquipmentRWA.read.name();

      console.log(`${colors.yellow}Investor: ${investorAddress}${colors.reset}`);
      console.log(`${colors.yellow}Token: ${name} (${symbol})${colors.reset}`);
      console.log(`${colors.yellow}Balance: ${formatEther(balance)} tokens${colors.reset}`);
    } catch (error) {
      console.error(`${colors.red}Error fetching balance: ${error}${colors.reset}`);
    }
  }

  async getNetAssetValue() {
    console.log(`${colors.cyan}${colors.bold}=== Net Asset Value ===${colors.reset}\n`);

    if (!this.heavyEquipmentRWA) {
      console.error(`${colors.red}HeavyEquipmentRWA contract not deployed yet!${colors.reset}`);
      return;
    }

    try {
      const nav = await this.heavyEquipmentRWA.read.getNetAssetValue();
      console.log(`${colors.yellow}Net Asset Value per token: ${formatEther(nav)} ETH${colors.reset}`);
    } catch (error) {
      console.error(`${colors.red}Error fetching NAV: ${error}${colors.reset}`);
    }
  }

  async checkTotalSupply() {
    console.log(`${colors.cyan}${colors.bold}=== Total Token Supply ===${colors.reset}\n`);

    if (!this.heavyEquipmentRWA) {
      console.error(`${colors.red}HeavyEquipmentRWA contract not deployed yet!${colors.reset}`);
      return;
    }

    try {
      const totalSupply = await this.heavyEquipmentRWA.read.totalSupply();
      const symbol = await this.heavyEquipmentRWA.read.symbol();
      console.log(`${colors.yellow}Total Supply: ${formatEther(totalSupply)} ${symbol}${colors.reset}`);
    } catch (error) {
      console.error(`${colors.red}Error fetching total supply: ${error}${colors.reset}`);
    }
  }

  async toggleEquipmentStatus(equipmentId: number) {
    console.log(`${colors.cyan}${colors.bold}=== Toggle Equipment Status ===${colors.reset}\n`);

    if (!this.heavyEquipmentRWA) {
      console.error(`${colors.red}HeavyEquipmentRWA contract not deployed yet!${colors.reset}`);
      return;
    }

    try {
      const equipment = await this.heavyEquipmentRWA.read.getEquipmentInfo([BigInt(equipmentId)]);
      const currentStatus = equipment[11];
      console.log(`${colors.yellow}Equipment ID ${equipmentId} current status: ${currentStatus ? 'Operational' : 'Not Operational'}${colors.reset}`);

      const newStatusInput = await this.getInput(`Set status to (true for 'Operational', false for 'Not Operational'): `);
      const newStatus = newStatusInput.toLowerCase() === 'true';

      const hash = await this.heavyEquipmentRWA.write.setEquipmentOperationalStatus([
        BigInt(equipmentId),
        newStatus
      ], {
        account: this.agents[0].account
      });

      await this.displayTransactionSummary(hash, "EQUIPMENT STATUS UPDATE", {
        "Equipment ID": equipmentId,
        "Previous Status": currentStatus ? 'Operational' : 'Not Operational',
        "New Status": newStatus ? 'Operational' : 'Not Operational'
      });
      
      console.log(`${colors.green}Equipment ${equipmentId} status updated to: ${newStatus ? 'Operational' : 'Not Operational'}${colors.reset}`);

    } catch (error) {
      console.error(`${colors.red}Error toggling equipment status: ${error}${colors.reset}`);
    }
  }

  async checkInvestorClaims(investorIndex: number) {
    console.log(`${colors.cyan}${colors.bold}=== Check Investor Claims ===${colors.reset}\n`);

    if (!this.identityRegistry || !this.claimIssuerIdentity) {
      console.error(`${colors.red}Identity Registry or Claim Issuer not set up!${colors.reset}`);
      return;
    }

    const investorIdentity = this.investorIdentities[investorIndex];
    if (!investorIdentity) {
      console.error(`${colors.red}Investor identity not found! Please register investor first.${colors.reset}`);
      return;
    }

    const investorAddress = this.investors[investorIndex].account.address;
    console.log(`${colors.yellow}Checking claims for Investor ${investorIndex + 1} (${investorAddress})${colors.reset}`);
    console.log(`  ${colors.cyan}Identity Contract:${colors.reset} ${investorIdentity.address}`);
    console.log(`  ${colors.cyan}Claim Issuer:${colors.reset}      ${this.claimIssuerIdentity.address}`);

    try {
      const hasKYC = await investorIdentity.read.getClaimIdsByTopic([1n]);
      const hasAML = await investorIdentity.read.getClaimIdsByTopic([2n]);
      const hasAccredited = await investorIdentity.read.getClaimIdsByTopic([3n]);

      console.log(`  ${colors.cyan}KYC (Topic 1):${colors.reset}      ${hasKYC.length > 0 ? colors.green + 'VERIFIED' : colors.red + 'NOT VERIFIED'}${colors.reset}`);
      console.log(`  ${colors.cyan}AML (Topic 2):${colors.reset}      ${hasAML.length > 0 ? colors.green + 'VERIFIED' : colors.red + 'NOT VERIFIED'}${colors.reset}`);
      console.log(`  ${colors.cyan}Accredited (Topic 3):${colors.reset} ${hasAccredited.length > 0 ? colors.green + 'VERIFIED' : colors.red + 'NOT VERIFIED'}${colors.reset}`);

    } catch (error) {
      console.error(`${colors.red}Error fetching investor claims: ${error}${colors.reset}`);
    }
  }

  async listAllEquipment() {
    console.log(`${colors.cyan}${colors.bold}=== List All Registered Equipment ===${colors.reset}\n`);

    if (!this.heavyEquipmentRWA) {
      console.error(`${colors.red}HeavyEquipmentRWA contract not deployed yet!${colors.reset}`);
      return;
    }

    try {
      const equipmentCounter = await this.heavyEquipmentRWA.read.equipmentCounter();
      const total = Number(equipmentCounter);

      if (total === 0) {
        console.log(`${colors.yellow}No equipment has been registered yet.${colors.reset}`);
        return;
      }

      console.log(`${colors.yellow}Total equipment registered: ${total}${colors.reset}`);
      console.log("-------------------------------------------------");

      for (let i = 1; i <= total; i++) {
        const equipment = await this.heavyEquipmentRWA.read.getEquipmentInfo([BigInt(i)]);
        console.log(`  ${colors.cyan}ID: ${i}${colors.reset}`);
        console.log(`    ${colors.yellow}Type:${colors.reset}   ${equipment[1]}`);
        console.log(`    ${colors.yellow}Model:${colors.reset}  ${equipment[3]}`);
        console.log(`    ${colors.yellow}Status:${colors.reset} ${equipment[11] ? colors.green + 'Operational' : colors.red + 'Not Operational'}${colors.reset}`);
        console.log("-------------------------------------------------");
      }

    } catch (error) {
      console.error(`${colors.red}Error listing all equipment: ${error}${colors.reset}`);
    }
  }

  async showMainMenu() {
    console.log("\n" + "=".repeat(50));
    console.log(`${colors.cyan}${colors.bold}HEAVY EQUIPMENT RWA PLATFORM - MAIN MENU${colors.reset}`);
    console.log("=".repeat(50));
    console.log("1. Deploy Contracts");
    console.log("2. Setup Identity Registry");
    console.log("3. Register Investor");
    console.log("4. Issue Claims to Investor");
    console.log("5. Register Equipment");
    console.log("6. Update Equipment Value");
    console.log("7. Record Maintenance");
    console.log("8. Mint Tokens");
    console.log("9. Burn Tokens");
    console.log("10. Transfer Tokens");
    console.log("11. Check Equipment Info");
    console.log("12. Check Investor Balance");
    console.log("13. Get Net Asset Value");
    console.log("14. Check Total Supply");
    console.log("15. Toggle Equipment Status");
    console.log("16. Check Investor Claims");
    console.log("17. List All Equipment");
    console.log("18. Run Full A-Z Demo");
    console.log("19. Add Trusted Claim Issuer");
    console.log("20. Remove Trusted Claim Issuer");
    console.log("21. Add Claim Topic");
    console.log("22. Get All Claim Topics");
    console.log("23. Get Identity From Address");
    console.log("24. Set Token URI");
    console.log("25. Get Token URI");
    console.log("26. Pause/Unpause Token Contract");
    console.log("27. Freeze/Unfreeze Investor Account");
    console.log("28. Get Token Holders Count");
    console.log("0. Exit");
    console.log("=".repeat(50));
  }

  async runFullDemo() {
    console.log(`${colors.cyan}${colors.bold}=== Running Full A-Z Demo ===${colors.reset}\n`);

    // 1. Deploy contracts
    await this.deployContracts();

    // 2. Setup identity registry
    await this.setupIdentityRegistry();

    // 3. Register investors
    for (let i = 0; i < 3; i++) {
      await this.registerInvestor(i);
    }

    // 4. Issue claims to investors
    for (let i = 0; i < 3; i++) {
      await this.issueClaimsToInvestor(i);
    }

    // 5. Register equipment
    const equipmentId = await this.registerEquipment();

    if (equipmentId !== null && equipmentId !== undefined) {
      // 6. Mint tokens
      await this.mintTokens();

      // 7. Update equipment value
      if (typeof equipmentId === 'number') {
        await this.updateEquipmentValue(equipmentId);

        // 8. Record maintenance
        await this.recordMaintenance(equipmentId);
      }

      // 9. Transfer tokens
      await this.transferTokens();
    }

    // 10. Check balances and NAV
    await this.checkInvestorBalance(0);
    await this.checkInvestorBalance(1);
    await this.getNetAssetValue();
    await this.checkTotalSupply();

    // 11. Check investor claims
    await this.checkInvestorClaims(0);

    console.log(`\n${colors.green}${colors.bold}Full A-Z demo completed successfully!${colors.reset}`);
  }

  async getInput(prompt: string): Promise<string> {
    const rl = (await import('readline')).createInterface({
      input: process.stdin,
      output: process.stdout
    });

    return new Promise((resolve) => {
      rl.question(prompt, (answer: string) => {
        rl.close();
        resolve(answer);
      });
    });
  }

  async addTrustedClaimIssuer() {
    console.log(`${colors.cyan}${colors.bold}=== Add Trusted Claim Issuer ===${colors.reset}\n`);
    
    if (!this.trustedIssuersRegistry) {
      console.error(`${colors.red}TrustedIssuersRegistry not deployed yet!${colors.reset}`);
      return;
    }

    const issuerAddress = await this.getInput("Enter claim issuer identity address: ");
    const topicCount = parseInt(await this.getInput("How many claim topics does this issuer support? "));
    const topics: bigint[] = [];
    
    for (let i = 0; i < topicCount; i++) {
      const topic = parseInt(await this.getInput(`Enter claim topic ${i + 1}: `));
      topics.push(BigInt(topic));
    }

    try {
      await this.trustedIssuersRegistry.write.addTrustedIssuer([issuerAddress as `0x${string}`, topics], {
        account: this.owners[0].account
      });
      console.log(`${colors.green}Trusted claim issuer added successfully!${colors.reset}`);
    } catch (error) {
      console.error(`${colors.red}Error adding trusted claim issuer: ${error}${colors.reset}`);
    }
  }

  async removeTrustedClaimIssuer() {
    console.log(`${colors.cyan}${colors.bold}=== Remove Trusted Claim Issuer ===${colors.reset}\n`);
    
    if (!this.trustedIssuersRegistry) {
      console.error(`${colors.red}TrustedIssuersRegistry not deployed yet!${colors.reset}`);
      return;
    }

    const issuerAddress = await this.getInput("Enter claim issuer identity address to remove: ");
    
    try {
      await this.trustedIssuersRegistry.write.removeTrustedIssuer([issuerAddress as `0x${string}`], {
        account: this.owners[0].account
      });
      console.log(`${colors.green}Trusted claim issuer removed successfully!${colors.reset}`);
    } catch (error) {
      console.error(`${colors.red}Error removing trusted claim issuer: ${error}${colors.reset}`);
    }
  }

  async addClaimTopic() {
    console.log(`${colors.cyan}${colors.bold}=== Add Claim Topic ===${colors.reset}\n`);
    
    if (!this.claimTopicsRegistry) {
      console.error(`${colors.red}ClaimTopicsRegistry not deployed yet!${colors.reset}`);
      return;
    }

    const topic = parseInt(await this.getInput("Enter new claim topic ID: "));
    
    try {
      await this.claimTopicsRegistry.write.addClaimTopic([BigInt(topic)], {
        account: this.owners[0].account
      });
      console.log(`${colors.green}Claim topic ${topic} added successfully!${colors.reset}`);
    } catch (error) {
      console.error(`${colors.red}Error adding claim topic: ${error}${colors.reset}`);
    }
  }

  async getAllClaimTopics() {
    console.log(`${colors.cyan}${colors.bold}=== All Claim Topics ===${colors.reset}\n`);
    
    if (!this.claimTopicsRegistry) {
      console.error(`${colors.red}ClaimTopicsRegistry not deployed yet!${colors.reset}`);
      return;
    }

    try {
      const topics = await this.claimTopicsRegistry.read.getClaimTopics();
      console.log(`${colors.green}Claim topics:${colors.reset}`);
      topics.forEach((topic: bigint, index: number) => {
        console.log(`  Topic ${index + 1}: ${topic.toString()}`);
      });
    } catch (error) {
      console.error(`${colors.red}Error getting claim topics: ${error}${colors.reset}`);
    }
  }

  async getIdentityFromAddress() {
    console.log(`${colors.cyan}${colors.bold}=== Get Identity From Address ===${colors.reset}\n`);
    
    if (!this.identityRegistry) {
      console.error(`${colors.red}IdentityRegistry not deployed yet!${colors.reset}`);
      return;
    }

    const address = await this.getInput("Enter wallet address: ");
    
    try {
      const identityAddress = await this.identityRegistry.read.identity([address as `0x${string}`]);
      console.log(`${colors.green}Identity for address ${address}:${colors.reset} ${identityAddress}`);
    } catch (error) {
      console.error(`${colors.red}Error getting identity: ${error}${colors.reset}`);
    }
  }

  async setTokenURI() {
    console.log(`${colors.cyan}${colors.bold}=== Set Token URI ===${colors.reset}\n`);
    
    if (!this.heavyEquipmentRWA) {
      console.error(`${colors.red}HeavyEquipmentRWA contract not deployed yet!${colors.reset}`);
      return;
    }

    const uri = await this.getInput("Enter token URI: ");
    
    try {
      await this.heavyEquipmentRWA.write.setTokenURI([uri], {
        account: this.owners[0].account
      });
      console.log(`${colors.green}Token URI set to: ${uri}${colors.reset}`);
    } catch (error) {
      console.error(`${colors.red}Error setting token URI: ${error}${colors.reset}`);
    }
  }

  async getTokenURI() {
    console.log(`${colors.cyan}${colors.bold}=== Get Token URI ===${colors.reset}\n`);
    
    if (!this.heavyEquipmentRWA) {
      console.error(`${colors.red}HeavyEquipmentRWA contract not deployed yet!${colors.reset}`);
      return;
    }

    try {
      const uri = await this.heavyEquipmentRWA.read.tokenURI();
      console.log(`${colors.green}Current Token URI:${colors.reset} ${uri}`);
    } catch (error) {
      console.error(`${colors.red}Error getting token URI: ${error}${colors.reset}`);
    }
  }

  async pauseUnpauseToken() {
    console.log(`${colors.cyan}${colors.bold}=== Pause/Unpause Token Contract ===${colors.reset}\n`);
    
    if (!this.heavyEquipmentRWA) {
      console.error(`${colors.red}HeavyEquipmentRWA contract not deployed yet!${colors.reset}`);
      return;
    }

    try {
      const isPaused = await this.heavyEquipmentRWA.read.paused();
      console.log(`Token contract is currently: ${isPaused ? 'PAUSED' : 'ACTIVE'}`);
      
      if (isPaused) {
        let hash = await this.heavyEquipmentRWA.write.unpause([], {
          account: this.owners[0].account
        });
        await this.displayTransactionSummary(hash, "TOKEN CONTRACT UNPAUSE");
        console.log(`${colors.green}Token contract unpaused!${colors.reset}`);
      } else {
        let hash = await this.heavyEquipmentRWA.write.pause([], {
          account: this.owners[0].account
        });
        await this.displayTransactionSummary(hash, "TOKEN CONTRACT PAUSE");
        console.log(`${colors.green}Token contract paused!${colors.reset}`);
      }
    } catch (error) {
      console.error(`${colors.red}Error toggling pause state: ${error}${colors.reset}`);
    }
  }

  async freezeUnfreezeInvestor(investorIndex: number) {
    console.log(`${colors.cyan}${colors.bold}=== Freeze/Unfreeze Investor Account ===${colors.reset}\n`);
    
    if (!this.heavyEquipmentRWA) {
      console.error(`${colors.red}HeavyEquipmentRWA contract not deployed yet!${colors.reset}`);
      return;
    }

    const investorAddress = this.investors[investorIndex].account.address;
    
    try {
      const isFrozen = await this.heavyEquipmentRWA.read.isFrozen([investorAddress as `0x${string}`]);
      console.log(`Investor ${investorIndex + 1} (${investorAddress}) is currently: ${isFrozen ? 'FROZEN' : 'ACTIVE'}`);
      
      let hash;
      if (isFrozen) {
        hash = await this.heavyEquipmentRWA.write.unfreezePartialTokens([investorAddress as `0x${string}`, parseEther("0")], {
          account: this.agents[0].account
        });
        await this.displayTransactionSummary(hash, "INVESTOR ACCOUNT UNFREEZE", {
          "Investor": investorAddress,
          "Status": "ACTIVE"
        });
        console.log(`${colors.green}Investor account unfrozen!${colors.reset}`);
      } else {
        const balance = await this.heavyEquipmentRWA.read.balanceOf([investorAddress as `0x${string}`]);
        hash = await this.heavyEquipmentRWA.write.freezePartialTokens([investorAddress as `0x${string}`, balance], {
          account: this.agents[0].account
        });
        await this.displayTransactionSummary(hash, "INVESTOR ACCOUNT FREEZE", {
          "Investor": investorAddress,
          "Amount Frozen": formatEther(balance),
          "Status": "FROZEN"
        });
        console.log(`${colors.green}Investor account frozen!${colors.reset}`);
      }
    } catch (error) {
      console.error(`${colors.red}Error toggling freeze state: ${error}${colors.reset}`);
    }
  }

  async getTokenHoldersCount() {
    console.log(`${colors.cyan}${colors.bold}=== Get Token Holders Count ===${colors.reset}\n`);
    
    if (!this.identityRegistry) {
      console.error(`${colors.red}IdentityRegistry not deployed yet!${colors.reset}`);
      return;
    }

    try {
      const count = await this.identityRegistry.read.investorCount();
      console.log(`${colors.green}Total token holders: ${count.toString()}${colors.reset}`);
    } catch (error) {
      console.error(`${colors.red}Error getting token holders count: ${error}${colors.reset}`);
    }
  }

  async run() {
    await this.initialize();

    let choice: string;
    do {
      await this.showMainMenu();
      choice = await this.getInput("Enter your choice: ");

      try {
        switch (choice) {
          case '1':
            await this.deployContracts();
            break;
          case '2':
            await this.setupIdentityRegistry();
            break;
          case '3':
            const investorIdx = parseInt(await this.getInput("Investor index (0-2): "));
            await this.registerInvestor(investorIdx);
            break;
          case '4':
            const claimIdx = parseInt(await this.getInput("Investor index (0-2): "));
            await this.issueClaimsToInvestor(claimIdx);
            break;
          case '5':
            await this.registerEquipment();
            break;
          case '6':
            const eqId1 = parseInt(await this.getInput("Equipment ID: "));
            await this.updateEquipmentValue(eqId1);
            break;
          case '7':
            const eqId2 = parseInt(await this.getInput("Equipment ID: "));
            await this.recordMaintenance(eqId2);
            break;
          case '8':
            await this.mintTokens();
            break;
          case '9':
            await this.burnTokens();
            break;
          case '10':
            await this.transferTokens();
            break;
          case '11':
            const eqId3 = parseInt(await this.getInput("Equipment ID: "));
            await this.checkEquipmentInfo(eqId3);
            break;
          case '12':
            const balanceIdx = parseInt(await this.getInput("Investor index (0-2): "));
            await this.checkInvestorBalance(balanceIdx);
            break;
          case '13':
            await this.getNetAssetValue();
            break;
          case '14':
            await this.checkTotalSupply();
            break;
          case '15':
            const eqId4 = parseInt(await this.getInput("Equipment ID: "));
            await this.toggleEquipmentStatus(eqId4);
            break;
          case '16':
            const claimIdx2 = parseInt(await this.getInput("Investor index (0-2): "));
            await this.checkInvestorClaims(claimIdx2);
            break;
          case '17':
            await this.listAllEquipment();
            break;
          case '18':
            await this.runFullDemo();
            break;
          case '19':
            await this.addTrustedClaimIssuer();
            break;
          case '20':
            await this.removeTrustedClaimIssuer();
            break;
          case '21':
            await this.addClaimTopic();
            break;
          case '22':
            await this.getAllClaimTopics();
            break;
          case '23':
            await this.getIdentityFromAddress();
            break;
          case '24':
            await this.setTokenURI();
            break;
          case '25':
            await this.getTokenURI();
            break;
          case '26':
            await this.pauseUnpauseToken();
            break;
          case '27':
            const freezeIdx = parseInt(await this.getInput("Investor index (0-2): "));
            await this.freezeUnfreezeInvestor(freezeIdx);
            break;
          case '28':
            await this.getTokenHoldersCount();
            break;
          case '0':
            console.log(`${colors.green}Goodbye!${colors.reset}`);
            break;
          default:
            console.log(`${colors.red}Invalid choice. Please try again.${colors.reset}`);
        }
      } catch (error) {
        console.error(`${colors.red}Error executing option ${choice}: ${error}${colors.reset}`);
        console.log(`${colors.yellow}Please try again or select another option.${colors.reset}`);
      }
    } while (choice !== '0');
  }
}

// Main execution
async function main() {
  const cli = new HeavyEquipmentRWA_CLI();
  try {
    await cli.run();
  } catch (error) {
    console.error(`${colors.red}Error running CLI:${colors.reset}`, error);
  }
}

// Execute main function when the script is run directly
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

export { HeavyEquipmentRWA_CLI };
