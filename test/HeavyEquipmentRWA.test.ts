import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.connect();

describe("HeavyEquipmentRWA", function () {
  let heavyEquipmentRWA;
  let identityRegistry;
  let compliance;
  let identityRegistryStorage;
  let claimTopicsRegistry;
  let trustedIssuersRegistry;
  let owner;
  let agent;
  let investor1;
  let investor2;
  let claimIssuer;

  beforeEach(async function () {
    [owner, agent, investor1, investor2, claimIssuer] = await ethers.getSigners();

    // Deploy Identity Registry Storage
    const IdentityRegistryStorage = await ethers.getContractFactory("IdentityRegistryStorage");
    identityRegistryStorage = await IdentityRegistryStorage.deploy();
    await identityRegistryStorage.waitForDeployment();
    await identityRegistryStorage.init();

    // Deploy Claim Topics Registry
    const ClaimTopicsRegistry = await ethers.getContractFactory("ClaimTopicsRegistry");
    claimTopicsRegistry = await ClaimTopicsRegistry.deploy();
    await claimTopicsRegistry.waitForDeployment();
    await claimTopicsRegistry.init();

    // Deploy Trusted Issuers Registry
    const TrustedIssuersRegistry = await ethers.getContractFactory("TrustedIssuersRegistry");
    trustedIssuersRegistry = await TrustedIssuersRegistry.deploy();
    await trustedIssuersRegistry.waitForDeployment();
    await trustedIssuersRegistry.init();

    // Deploy Identity Registry
    const IdentityRegistry = await ethers.getContractFactory("IdentityRegistry");
    identityRegistry = await IdentityRegistry.deploy();
    await identityRegistry.waitForDeployment();
    await identityRegistry.init(
      await trustedIssuersRegistry.getAddress(),
      await claimTopicsRegistry.getAddress(),
      await identityRegistryStorage.getAddress()
    );

    // Deploy Modular Compliance
    const ModularCompliance = await ethers.getContractFactory("ModularCompliance");
    compliance = await ModularCompliance.deploy();
    await compliance.waitForDeployment();
    await compliance.init();

    // Deploy HeavyEquipmentRWA Token
    const HeavyEquipmentRWA = await ethers.getContractFactory("HeavyEquipmentRWA");
    heavyEquipmentRWA = await HeavyEquipmentRWA.deploy();
    await heavyEquipmentRWA.waitForDeployment();

    // Initialize the token
    await heavyEquipmentRWA.init(
      await identityRegistry.getAddress(),
      await compliance.getAddress(),
      "Heavy Equipment Token",
      "HET",
      18,
      owner.address
    );
    
    // Bind compliance to token
    await compliance.bindToken(await heavyEquipmentRWA.getAddress());

    // Setup Identity Registry Storage
    await identityRegistryStorage.bindIdentityRegistry(await identityRegistry.getAddress());
    
    // Add agents to Identity Registry (owner needs to be agent to register identities)
    await identityRegistry.addAgent(owner.address);
    await identityRegistry.addAgent(agent.address);
    
    // Add agent to the token contract
    await heavyEquipmentRWA.addAgent(agent.address);

    // Deploy Identity contracts for investors
    const Identity = await ethers.getContractFactory("Identity");
    
    const identity1 = await Identity.deploy(investor1.address, true);
    await identity1.waitForDeployment();
    
    const identity2 = await Identity.deploy(investor2.address, true);
    await identity2.waitForDeployment();

    // Register investors in Identity Registry (now owner has agent role)
    await identityRegistry.registerIdentity(
      investor1.address,
      await identity1.getAddress(),
      0 // country code
    );

    await identityRegistry.registerIdentity(
      investor2.address,
      await identity2.getAddress(),
      0 // country code
    );

    // Set minimum equipment value
    await heavyEquipmentRWA.setMinimumEquipmentValue(ethers.parseEther("1"));
  });

  describe("Equipment Registration", function () {
    it("Should register equipment with valid parameters", async function () {
      const equipmentParams = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2023,
        serialNumber: "CAT123456",
        registrationNumber: "REG001",
        location: "Construction Site A",
        purchasePrice: ethers.parseEther("2"),
        insurancePolicy: "INS-2024-001",
        ipfsDocumentHash: "QmX1234567890",
        hourlyRentalRate: ethers.parseEther("0.1")
      };

      await expect(
        heavyEquipmentRWA.connect(agent).registerEquipment(equipmentParams)
      )
        .to.emit(heavyEquipmentRWA, "EquipmentRegistered")
        .withArgs(1n, equipmentParams.serialNumber, equipmentParams.purchasePrice);

      const equipment = await heavyEquipmentRWA.getEquipmentInfo(1);
      expect(equipment.serialNumber).to.equal("CAT123456");
      expect(equipment.manufacturer).to.equal("Caterpillar");
      expect(equipment.currentValue).to.equal(ethers.parseEther("2"));
    });

    it("Should increment equipment counter correctly", async function () {
      const params1 = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2023,
        serialNumber: "CAT001",
        registrationNumber: "REG001",
        location: "Site A",
        purchasePrice: ethers.parseEther("2"),
        insurancePolicy: "INS-001",
        ipfsDocumentHash: "QmHash1",
        hourlyRentalRate: ethers.parseEther("0.1")
      };

      const params2 = { ...params1, serialNumber: "CAT002", registrationNumber: "REG002" };

      await heavyEquipmentRWA.connect(agent).registerEquipment(params1);
      await heavyEquipmentRWA.connect(agent).registerEquipment(params2);

      expect(await heavyEquipmentRWA.equipmentCounter()).to.equal(2n);
    });

    it("Should revert if purchase price is below minimum", async function () {
      const equipmentParams = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2023,
        serialNumber: "CAT123456",
        registrationNumber: "REG001",
        location: "Site A",
        purchasePrice: ethers.parseEther("0.5"), // Below minimum
        insurancePolicy: "INS-001",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("0.1")
      };

      await expect(
        heavyEquipmentRWA.connect(agent).registerEquipment(equipmentParams)
      ).to.be.revertedWithCustomError(heavyEquipmentRWA, "EquipmentValueBelowMinimum");
    });

    it("Should revert if serial number is empty", async function () {
      const equipmentParams = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2023,
        serialNumber: "",
        registrationNumber: "REG001",
        location: "Site A",
        purchasePrice: ethers.parseEther("2"),
        insurancePolicy: "INS-001",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("0.1")
      };

      await expect(
        heavyEquipmentRWA.connect(agent).registerEquipment(equipmentParams)
      ).to.be.revertedWithCustomError(heavyEquipmentRWA, "SerialNumberRequired");
    });

    it("Should revert if serial number is already registered", async function () {
      const equipmentParams = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2023,
        serialNumber: "CAT123456",
        registrationNumber: "REG001",
        location: "Site A",
        purchasePrice: ethers.parseEther("2"),
        insurancePolicy: "INS-001",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("0.1")
      };

      await heavyEquipmentRWA.connect(agent).registerEquipment(equipmentParams);

      await expect(
        heavyEquipmentRWA.connect(agent).registerEquipment(equipmentParams)
      ).to.be.revertedWithCustomError(heavyEquipmentRWA, "SerialNumberAlreadyRegistered");
    });

    it("Should revert if year of manufacture is invalid", async function () {
      const equipmentParams = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2050, // Future year
        serialNumber: "CAT123456",
        registrationNumber: "REG001",
        location: "Site A",
        purchasePrice: ethers.parseEther("2"),
        insurancePolicy: "INS-001",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("0.1")
      };

      await expect(
        heavyEquipmentRWA.connect(agent).registerEquipment(equipmentParams)
      ).to.be.revertedWithCustomError(heavyEquipmentRWA, "InvalidYear");
    });

    it("Should update total equipment value after registration", async function () {
      const initialValue = await heavyEquipmentRWA.totalEquipmentValue();
      
      const equipmentParams = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2023,
        serialNumber: "CAT123456",
        registrationNumber: "REG001",
        location: "Site A",
        purchasePrice: ethers.parseEther("2"),
        insurancePolicy: "INS-001",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("0.1")
      };

      await heavyEquipmentRWA.connect(agent).registerEquipment(equipmentParams);
      
      const newValue = await heavyEquipmentRWA.totalEquipmentValue();
      expect(newValue).to.equal(initialValue + ethers.parseEther("2"));
    });

    it("Should only allow agents to register equipment", async function () {
      const equipmentParams = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2023,
        serialNumber: "CAT123456",
        registrationNumber: "REG001",
        location: "Site A",
        purchasePrice: ethers.parseEther("2"),
        insurancePolicy: "INS-001",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("0.1")
      };

      await expect(
        heavyEquipmentRWA.connect(investor1).registerEquipment(equipmentParams)
      ).to.be.revertedWith("AgentRole: caller does not have the Agent role");
    });
  });

  describe("Equipment Value Updates", function () {
    beforeEach(async function () {
      const equipmentParams = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2023,
        serialNumber: "CAT123456",
        registrationNumber: "REG001",
        location: "Site A",
        purchasePrice: ethers.parseEther("2"),
        insurancePolicy: "INS-001",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("0.1")
      };

      await heavyEquipmentRWA.connect(agent).registerEquipment(equipmentParams);
    });

    it("Should update equipment value and emit event", async function () {
      const newValue = ethers.parseEther("2.5");
      
      await expect(
        heavyEquipmentRWA.connect(agent).updateEquipmentValue(
          1,
          newValue,
          "Certified Appraiser",
          "QmNewHash"
        )
      )
        .to.emit(heavyEquipmentRWA, "EquipmentValueUpdated")
        .withArgs(1n, newValue);

      const equipment = await heavyEquipmentRWA.getEquipmentInfo(1);
      expect(equipment.currentValue).to.equal(newValue);
    });

    it("Should update total equipment value correctly", async function () {
      const initialTotal = await heavyEquipmentRWA.totalEquipmentValue();
      const newValue = ethers.parseEther("3");
      
      await heavyEquipmentRWA.connect(agent).updateEquipmentValue(
        1,
        newValue,
        "Appraiser",
        "QmHash"
      );

      const newTotal = await heavyEquipmentRWA.totalEquipmentValue();
      expect(newTotal).to.equal(initialTotal - ethers.parseEther("2") + newValue);
    });

    it("Should create valuation history record", async function () {
      await heavyEquipmentRWA.connect(agent).updateEquipmentValue(
        1,
        ethers.parseEther("2.5"),
        "Appraiser Name",
        "QmNewHash"
      );

      const history = await heavyEquipmentRWA.getValuationHistory(1);
      expect(history.length).to.equal(2); // Initial + update
      expect(history[1].value).to.equal(ethers.parseEther("2.5"));
      expect(history[1].appraiser).to.equal("Appraiser Name");
    });

    it("Should revert if new value is zero", async function () {
      await expect(
        heavyEquipmentRWA.connect(agent).updateEquipmentValue(
          1,
          0,
          "Appraiser",
          "QmHash"
        )
      ).to.be.revertedWithCustomError(heavyEquipmentRWA, "ValueMustBePositive");
    });

    it("Should revert for invalid equipment ID", async function () {
      await expect(
        heavyEquipmentRWA.connect(agent).updateEquipmentValue(
          999,
          ethers.parseEther("2"),
          "Appraiser",
          "QmHash"
        )
      ).to.be.revertedWithCustomError(heavyEquipmentRWA, "InvalidEquipmentId");
    });
  });

  describe("Maintenance Records", function () {
    beforeEach(async function () {
      const equipmentParams = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2023,
        serialNumber: "CAT123456",
        registrationNumber: "REG001",
        location: "Site A",
        purchasePrice: ethers.parseEther("2"),
        insurancePolicy: "INS-001",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("0.1")
      };

      await heavyEquipmentRWA.connect(agent).registerEquipment(equipmentParams);
    });

    it("Should record maintenance and emit event", async function () {
      const maintenanceCost = ethers.parseEther("0.1");
      const nextMaintenance = Math.floor(Date.now() / 1000) + 7776000; // 90 days

      await expect(
        heavyEquipmentRWA.connect(agent).recordMaintenance(
          1,
          "Oil change and filter replacement",
          maintenanceCost,
          "Maintenance Corp",
          "QmMaintenanceHash",
          nextMaintenance
        )
      )
        .to.emit(heavyEquipmentRWA, "MaintenanceRecorded")
        .withArgs(1n, maintenanceCost);
    });

    it("Should update maintenance dates", async function () {
      const nextMaintenance = Math.floor(Date.now() / 1000) + 7776000;

      await heavyEquipmentRWA.connect(agent).recordMaintenance(
        1,
        "Regular maintenance",
        ethers.parseEther("0.1"),
        "Service Provider",
        "QmHash",
        nextMaintenance
      );

      const equipment = await heavyEquipmentRWA.getEquipmentInfo(1);
      expect(equipment.nextMaintenanceDate).to.equal(nextMaintenance);
    });

    it("Should create maintenance history", async function () {
      const nextMaintenance = Math.floor(Date.now() / 1000) + 7776000;

      await heavyEquipmentRWA.connect(agent).recordMaintenance(
        1,
        "Maintenance 1",
        ethers.parseEther("0.1"),
        "Provider 1",
        "QmHash1",
        nextMaintenance
      );

      await heavyEquipmentRWA.connect(agent).recordMaintenance(
        1,
        "Maintenance 2",
        ethers.parseEther("0.2"),
        "Provider 2",
        "QmHash2",
        nextMaintenance + 7776000
      );

      const history = await heavyEquipmentRWA.getMaintenanceHistory(1);
      expect(history.length).to.equal(2);
      expect(history[0].description).to.equal("Maintenance 1");
      expect(history[1].cost).to.equal(ethers.parseEther("0.2"));
    });

    it("Should revert if description is empty", async function () {
      const nextMaintenance = Math.floor(Date.now() / 1000) + 7776000;

      await expect(
        heavyEquipmentRWA.connect(agent).recordMaintenance(
          1,
          "",
          ethers.parseEther("0.1"),
          "Provider",
          "QmHash",
          nextMaintenance
        )
      ).to.be.revertedWithCustomError(heavyEquipmentRWA, "DescriptionRequired");
    });

    it("Should revert if next maintenance date is in the past", async function () {
      const pastDate = Math.floor(Date.now() / 1000) - 86400; // Yesterday

      await expect(
        heavyEquipmentRWA.connect(agent).recordMaintenance(
          1,
          "Maintenance",
          ethers.parseEther("0.1"),
          "Provider",
          "QmHash",
          pastDate
        )
      ).to.be.revertedWithCustomError(heavyEquipmentRWA, "InvalidDate");
    });
  });

  describe("Equipment Status Management", function () {
    beforeEach(async function () {
      const equipmentParams = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2023,
        serialNumber: "CAT123456",
        registrationNumber: "REG001",
        location: "Site A",
        purchasePrice: ethers.parseEther("2"),
        insurancePolicy: "INS-001",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("0.1")
      };

      await heavyEquipmentRWA.connect(agent).registerEquipment(equipmentParams);
    });

    it("Should update equipment status", async function () {
      await heavyEquipmentRWA.connect(agent).updateStatus(1, false, false);

      const equipment = await heavyEquipmentRWA.getEquipmentInfo(1);
      expect(equipment.isActive).to.equal(false);
      expect(equipment.isOperational).to.equal(false);
    });

    it("Should update location", async function () {
      await heavyEquipmentRWA.connect(agent).updateLocation(1, "New Site B");

      const equipment = await heavyEquipmentRWA.getEquipmentInfo(1);
      expect(equipment.location).to.equal("New Site B");
    });

    it("Should revert if location is empty", async function () {
      await expect(
        heavyEquipmentRWA.connect(agent).updateLocation(1, "")
      ).to.be.revertedWithCustomError(heavyEquipmentRWA, "LocationRequired");
    });

    it("Should update documents", async function () {
      await heavyEquipmentRWA.connect(agent).updateDocuments(1, "QmNewDocHash");

      const equipment = await heavyEquipmentRWA.getEquipmentInfo(1);
      expect(equipment.ipfsDocumentHash).to.equal("QmNewDocHash");
    });

    it("Should revert if document hash is empty", async function () {
      await expect(
        heavyEquipmentRWA.connect(agent).updateDocuments(1, "")
      ).to.be.revertedWithCustomError(heavyEquipmentRWA, "HashRequired");
    });
  });

  describe("Token Management", function () {
    it("Should mint tokens to verified investor", async function () {
      const mintAmount = ethers.parseEther("100");

      await heavyEquipmentRWA.connect(agent).mintTokens(investor1.address, mintAmount);

      const balance = await heavyEquipmentRWA.balanceOf(investor1.address);
      expect(balance).to.equal(mintAmount);
    });

    it("Should revert if minting to unverified investor", async function () {
      const unverifiedAddress = ethers.Wallet.createRandom().address;
      const mintAmount = ethers.parseEther("100");

      await expect(
        heavyEquipmentRWA.connect(agent).mintTokens(unverifiedAddress, mintAmount)
      ).to.be.revertedWithCustomError(heavyEquipmentRWA, "InvestorNotVerified");
    });

    it("Should revert if minting zero amount", async function () {
      await expect(
        heavyEquipmentRWA.connect(agent).mintTokens(investor1.address, 0)
      ).to.be.revertedWithCustomError(heavyEquipmentRWA, "InvalidAmount");
    });

    it("Should revert if minting to zero address", async function () {
      // Note: InvestorNotVerified is checked before ZeroAddress in the modifier
      await expect(
        heavyEquipmentRWA.connect(agent).mintTokens(ethers.ZeroAddress, ethers.parseEther("100"))
      ).to.be.revertedWithCustomError(heavyEquipmentRWA, "InvestorNotVerified");
    });

    it("Should burn tokens from investor", async function () {
      const mintAmount = ethers.parseEther("100");
      const burnAmount = ethers.parseEther("30");

      await heavyEquipmentRWA.connect(agent).mintTokens(investor1.address, mintAmount);
      await heavyEquipmentRWA.connect(agent).burnTokens(investor1.address, burnAmount);

      const balance = await heavyEquipmentRWA.balanceOf(investor1.address);
      expect(balance).to.equal(mintAmount - burnAmount);
    });
  });

  describe("Net Asset Value (NAV)", function () {
    it("Should return zero NAV when no tokens are minted", async function () {
      const nav = await heavyEquipmentRWA.getNetAssetValue();
      expect(nav).to.equal(0n);
    });

    it("Should calculate NAV correctly", async function () {
      // Register equipment worth 10 ETH
      const equipmentParams = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2023,
        serialNumber: "CAT123456",
        registrationNumber: "REG001",
        location: "Site A",
        purchasePrice: ethers.parseEther("10"),
        insurancePolicy: "INS-001",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("0.1")
      };

      await heavyEquipmentRWA.connect(agent).registerEquipment(equipmentParams);

      // Mint 1000 tokens
      await heavyEquipmentRWA.connect(agent).mintTokens(
        investor1.address,
        ethers.parseEther("1000")
      );

      const nav = await heavyEquipmentRWA.getNetAssetValue();
      // NAV = (10 ETH * 10^18) / 1000 tokens = 0.01 ETH per token
      expect(nav).to.equal(ethers.parseEther("0.01"));
    });

    it("Should update NAV when equipment value changes", async function () {
      const equipmentParams = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2023,
        serialNumber: "CAT123456",
        registrationNumber: "REG001",
        location: "Site A",
        purchasePrice: ethers.parseEther("10"),
        insurancePolicy: "INS-001",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("0.1")
      };

      await heavyEquipmentRWA.connect(agent).registerEquipment(equipmentParams);
      await heavyEquipmentRWA.connect(agent).mintTokens(
        investor1.address,
        ethers.parseEther("1000")
      );

      const navBefore = await heavyEquipmentRWA.getNetAssetValue();

      // Update equipment value to 15 ETH
      await heavyEquipmentRWA.connect(agent).updateEquipmentValue(
        1,
        ethers.parseEther("15"),
        "Appraiser",
        "QmNewHash"
      );

      const navAfter = await heavyEquipmentRWA.getNetAssetValue();
      expect(navAfter).to.be.greaterThan(navBefore);
      expect(navAfter).to.equal(ethers.parseEther("0.015")); // 15 ETH / 1000 tokens
    });
  });

  describe("View Functions", function () {
    it("Should get equipment info by ID", async function () {
      const equipmentParams = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2023,
        serialNumber: "CAT123456",
        registrationNumber: "REG001",
        location: "Site A",
        purchasePrice: ethers.parseEther("2"),
        insurancePolicy: "INS-001",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("0.1")
      };

      await heavyEquipmentRWA.connect(agent).registerEquipment(equipmentParams);

      const equipment = await heavyEquipmentRWA.getEquipmentInfo(1);
      expect(equipment.serialNumber).to.equal("CAT123456");
      expect(equipment.manufacturer).to.equal("Caterpillar");
    });

    it("Should get equipment ID by serial number", async function () {
      const equipmentParams = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2023,
        serialNumber: "CAT123456",
        registrationNumber: "REG001",
        location: "Site A",
        purchasePrice: ethers.parseEther("2"),
        insurancePolicy: "INS-001",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("0.1")
      };

      await heavyEquipmentRWA.connect(agent).registerEquipment(equipmentParams);

      const equipmentId = await heavyEquipmentRWA.getEquipmentIdBySerial("CAT123456");
      expect(equipmentId).to.equal(1n);
    });

    it("Should return 0 for non-existent serial number", async function () {
      const equipmentId = await heavyEquipmentRWA.getEquipmentIdBySerial("NONEXISTENT");
      expect(equipmentId).to.equal(0n);
    });
  });

  describe("Configuration", function () {
    it("Should update minimum equipment value", async function () {
      const newMinimum = ethers.parseEther("5");
      
      await heavyEquipmentRWA.setMinimumEquipmentValue(newMinimum);

      expect(await heavyEquipmentRWA.minimumEquipmentValue()).to.equal(newMinimum);
    });

    it("Should revert if setting minimum to zero", async function () {
      await expect(
        heavyEquipmentRWA.setMinimumEquipmentValue(0)
      ).to.be.revertedWithCustomError(heavyEquipmentRWA, "InvalidMinimum");
    });

    it("Should only allow owner to update minimum value", async function () {
      await expect(
        heavyEquipmentRWA.connect(agent).setMinimumEquipmentValue(ethers.parseEther("5"))
      ).to.be.revertedWith("Ownable: caller is not the owner");
    });
  });

  describe("Emergency Functions", function () {
    it("Should allow emergency withdrawal by owner", async function () {
      // Send some ETH to contract
      await owner.sendTransaction({
        to: heavyEquipmentRWA.target,
        value: ethers.parseEther("1")
      });

      const initialBalance = await ethers.provider.getBalance(owner.address);
      
      await heavyEquipmentRWA.emergencyWithdraw(
        owner.address,
        ethers.parseEther("1")
      );

      const finalBalance = await ethers.provider.getBalance(owner.address);
      expect(finalBalance).to.be.greaterThan(initialBalance);
    });

    it("Should revert emergency withdrawal to zero address", async function () {
      await expect(
        heavyEquipmentRWA.emergencyWithdraw(ethers.ZeroAddress, ethers.parseEther("1"))
      ).to.be.revertedWithCustomError(heavyEquipmentRWA, "ZeroAddress");
    });

    it("Should revert emergency withdrawal of zero amount", async function () {
      await expect(
        heavyEquipmentRWA.emergencyWithdraw(owner.address, 0)
      ).to.be.revertedWithCustomError(heavyEquipmentRWA, "InvalidAmount");
    });

    it("Should only allow owner to perform emergency withdrawal", async function () {
      await owner.sendTransaction({
        to: heavyEquipmentRWA.target,
        value: ethers.parseEther("1")
      });

      await expect(
        heavyEquipmentRWA.connect(investor1).emergencyWithdraw(
          investor1.address,
          ethers.parseEther("1")
        )
      ).to.be.revertedWith("Ownable: caller is not the owner");
    });
  });

  describe("Event Aggregation", function () {
    it("Should track all equipment registrations through events", async function () {
      const deploymentBlockNumber = await ethers.provider.getBlockNumber();

      // Register multiple equipment
      for (let i = 1; i <= 5; i++) {
        const params = {
          equipmentType: "Excavator",
          manufacturer: "Caterpillar",
          model: `32${i}D`,
          yearOfManufacture: 2023,
          serialNumber: `CAT00${i}`,
          registrationNumber: `REG00${i}`,
          location: `Site ${i}`,
          purchasePrice: ethers.parseEther("2"),
          insurancePolicy: `INS-00${i}`,
          ipfsDocumentHash: `QmHash${i}`,
          hourlyRentalRate: ethers.parseEther("0.1")
        };

        await heavyEquipmentRWA.connect(agent).registerEquipment(params);
      }

      const events = await heavyEquipmentRWA.queryFilter(
        heavyEquipmentRWA.filters.EquipmentRegistered(),
        deploymentBlockNumber,
        "latest"
      );

      expect(events.length).to.equal(5);
      
      // Verify total value from events
      let totalValue = 0n;
      for (const event of events) {
        totalValue += event.args.purchasePrice;
      }

      expect(totalValue).to.equal(ethers.parseEther("10")); // 5 * 2 ETH
    });

    it("Should track valuation changes through events", async function () {
      const equipmentParams = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2023,
        serialNumber: "CAT123456",
        registrationNumber: "REG001",
        location: "Site A",
        purchasePrice: ethers.parseEther("10"),
        insurancePolicy: "INS-001",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("0.1")
      };

      await heavyEquipmentRWA.connect(agent).registerEquipment(equipmentParams);
      const deploymentBlockNumber = await ethers.provider.getBlockNumber();

      // Perform multiple valuations
      const valuations = [12, 11, 13, 15];
      for (const val of valuations) {
        await heavyEquipmentRWA.connect(agent).updateEquipmentValue(
          1,
          ethers.parseEther(val.toString()),
          "Appraiser",
          "QmHash"
        );
      }

      const events = await heavyEquipmentRWA.queryFilter(
        heavyEquipmentRWA.filters.EquipmentValueUpdated(),
        deploymentBlockNumber,
        "latest"
      );

      expect(events.length).to.equal(4);
      expect(events[events.length - 1].args.newValue).to.equal(ethers.parseEther("15"));
    });

    it("Should track maintenance records through events", async function () {
      const equipmentParams = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2023,
        serialNumber: "CAT123456",
        registrationNumber: "REG001",
        location: "Site A",
        purchasePrice: ethers.parseEther("2"),
        insurancePolicy: "INS-001",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("0.1")
      };

      await heavyEquipmentRWA.connect(agent).registerEquipment(equipmentParams);
      const deploymentBlockNumber = await ethers.provider.getBlockNumber();

      const maintenanceCosts = [0.1, 0.2, 0.15, 0.3];
      const nextMaintenance = Math.floor(Date.now() / 1000) + 7776000;

      for (let i = 0; i < maintenanceCosts.length; i++) {
        await heavyEquipmentRWA.connect(agent).recordMaintenance(
          1,
          `Maintenance ${i + 1}`,
          ethers.parseEther(maintenanceCosts[i].toString()),
          "Service Provider",
          "QmHash",
          nextMaintenance + (i * 7776000)
        );
      }

      const events = await heavyEquipmentRWA.queryFilter(
        heavyEquipmentRWA.filters.MaintenanceRecorded(),
        deploymentBlockNumber,
        "latest"
      );

      expect(events.length).to.equal(4);

      // Calculate total maintenance cost from events
      let totalMaintenanceCost = 0n;
      for (const event of events) {
        totalMaintenanceCost += event.args.cost;
      }

      expect(totalMaintenanceCost).to.equal(ethers.parseEther("0.75")); // 0.1 + 0.2 + 0.15 + 0.3
    });
  });

  describe("Complex Scenarios", function () {
    it("Should handle multiple equipment with different values", async function () {
      const equipment1 = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2023,
        serialNumber: "CAT001",
        registrationNumber: "REG001",
        location: "Site A",
        purchasePrice: ethers.parseEther("10"),
        insurancePolicy: "INS-001",
        ipfsDocumentHash: "QmHash1",
        hourlyRentalRate: ethers.parseEther("0.1")
      };

      const equipment2 = {
        equipmentType: "Bulldozer",
        manufacturer: "Komatsu",
        model: "D65",
        yearOfManufacture: 2022,
        serialNumber: "KOM002",
        registrationNumber: "REG002",
        location: "Site B",
        purchasePrice: ethers.parseEther("15"),
        insurancePolicy: "INS-002",
        ipfsDocumentHash: "QmHash2",
        hourlyRentalRate: ethers.parseEther("0.15")
      };

      await heavyEquipmentRWA.connect(agent).registerEquipment(equipment1);
      await heavyEquipmentRWA.connect(agent).registerEquipment(equipment2);

      // Mint tokens
      await heavyEquipmentRWA.connect(agent).mintTokens(
        investor1.address,
        ethers.parseEther("1000")
      );

      const totalValue = await heavyEquipmentRWA.totalEquipmentValue();
      expect(totalValue).to.equal(ethers.parseEther("25")); // 10 + 15

      const nav = await heavyEquipmentRWA.getNetAssetValue();
      expect(nav).to.equal(ethers.parseEther("0.025")); // 25 / 1000
    });

    it("Should handle equipment lifecycle: register, value update, maintenance, status change", async function () {
      // Register equipment
      const params = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2023,
        serialNumber: "CAT123",
        registrationNumber: "REG123",
        location: "Site A",
        purchasePrice: ethers.parseEther("10"),
        insurancePolicy: "INS-123",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("0.1")
      };

      await heavyEquipmentRWA.connect(agent).registerEquipment(params);

      // Update value after 1 year (appreciation)
      await heavyEquipmentRWA.connect(agent).updateEquipmentValue(
        1,
        ethers.parseEther("11"),
        "Year 1 Appraisal",
        "QmHash1"
      );

      // Record maintenance
      const nextMaintenance = Math.floor(Date.now() / 1000) + 7776000;
      await heavyEquipmentRWA.connect(agent).recordMaintenance(
        1,
        "Regular service",
        ethers.parseEther("0.5"),
        "Service Co",
        "QmMaintHash",
        nextMaintenance
      );

      // Update location
      await heavyEquipmentRWA.connect(agent).updateLocation(1, "Site B");

      // Change status to inactive
      await heavyEquipmentRWA.connect(agent).updateStatus(1, false, true);

      const equipment = await heavyEquipmentRWA.getEquipmentInfo(1);
      expect(equipment.currentValue).to.equal(ethers.parseEther("11"));
      expect(equipment.location).to.equal("Site B");
      expect(equipment.isActive).to.equal(false);
      expect(equipment.isOperational).to.equal(true);

      const valuationHistory = await heavyEquipmentRWA.getValuationHistory(1);
      expect(valuationHistory.length).to.equal(2); // Initial + 1 update

      const maintenanceHistory = await heavyEquipmentRWA.getMaintenanceHistory(1);
      expect(maintenanceHistory.length).to.equal(1);
    });

    it("Should correctly distribute tokens to multiple investors", async function () {
      const params = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2023,
        serialNumber: "CAT123",
        registrationNumber: "REG123",
        location: "Site A",
        purchasePrice: ethers.parseEther("100"),
        insurancePolicy: "INS-123",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("1")
      };

      await heavyEquipmentRWA.connect(agent).registerEquipment(params);

      // Mint tokens to multiple investors
      await heavyEquipmentRWA.connect(agent).mintTokens(
        investor1.address,
        ethers.parseEther("600")
      );

      await heavyEquipmentRWA.connect(agent).mintTokens(
        investor2.address,
        ethers.parseEther("400")
      );

      const totalSupply = await heavyEquipmentRWA.totalSupply();
      expect(totalSupply).to.equal(ethers.parseEther("1000"));

      const balance1 = await heavyEquipmentRWA.balanceOf(investor1.address);
      const balance2 = await heavyEquipmentRWA.balanceOf(investor2.address);

      expect(balance1).to.equal(ethers.parseEther("600"));
      expect(balance2).to.equal(ethers.parseEther("400"));

      // NAV should be 0.1 (100 / 1000)
      const nav = await heavyEquipmentRWA.getNetAssetValue();
      expect(nav).to.equal(ethers.parseEther("0.1"));
    });

    it("Should handle depreciation scenario", async function () {
      const params = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2020,
        serialNumber: "CAT123",
        registrationNumber: "REG123",
        location: "Site A",
        purchasePrice: ethers.parseEther("100"),
        insurancePolicy: "INS-123",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("1")
      };

      await heavyEquipmentRWA.connect(agent).registerEquipment(params);
      await heavyEquipmentRWA.connect(agent).mintTokens(
        investor1.address,
        ethers.parseEther("1000")
      );

      const initialNav = await heavyEquipmentRWA.getNetAssetValue();

      // Depreciation over 3 years (10% per year)
      await heavyEquipmentRWA.connect(agent).updateEquipmentValue(
        1,
        ethers.parseEther("90"),
        "Year 1 Appraisal",
        "QmHash1"
      );

      await heavyEquipmentRWA.connect(agent).updateEquipmentValue(
        1,
        ethers.parseEther("81"),
        "Year 2 Appraisal",
        "QmHash2"
      );

      await heavyEquipmentRWA.connect(agent).updateEquipmentValue(
        1,
        ethers.parseEther("72.9"),
        "Year 3 Appraisal",
        "QmHash3"
      );

      const finalNav = await heavyEquipmentRWA.getNetAssetValue();
      expect(finalNav).to.be.lessThan(initialNav);
      expect(finalNav).to.equal(ethers.parseEther("0.0729")); // 72.9 / 1000
    });
  });

  describe("Edge Cases", function () {
    it("Should handle equipment with minimum allowed value", async function () {
      const params = {
        equipmentType: "Small Excavator",
        manufacturer: "Kubota",
        model: "U17",
        yearOfManufacture: 2023,
        serialNumber: "KUB001",
        registrationNumber: "REG001",
        location: "Site A",
        purchasePrice: ethers.parseEther("1"), // Exactly minimum
        insurancePolicy: "INS-001",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("0.05")
      };

      await expect(
        heavyEquipmentRWA.connect(agent).registerEquipment(params)
      ).to.not.be.revert(ethers);
    });

    it("Should handle very large equipment values", async function () {
      const params = {
        equipmentType: "Mining Truck",
        manufacturer: "Caterpillar",
        model: "797F",
        yearOfManufacture: 2023,
        serialNumber: "CAT999",
        registrationNumber: "REG999",
        location: "Mine Site",
        purchasePrice: ethers.parseEther("5000000"), // Very expensive
        insurancePolicy: "INS-999",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("1000")
      };

      await heavyEquipmentRWA.connect(agent).registerEquipment(params);

      const equipment = await heavyEquipmentRWA.getEquipmentInfo(1);
      expect(equipment.purchasePrice).to.equal(ethers.parseEther("5000000"));
    });

    it("Should handle equipment from year 1900", async function () {
      const params = {
        equipmentType: "Historical Equipment",
        manufacturer: "Ancient Co",
        model: "Old1",
        yearOfManufacture: 1900, // Minimum allowed year
        serialNumber: "OLD001",
        registrationNumber: "REG001",
        location: "Museum",
        purchasePrice: ethers.parseEther("2"),
        insurancePolicy: "INS-001",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("0.1")
      };

      await expect(
        heavyEquipmentRWA.connect(agent).registerEquipment(params)
      ).to.not.be.revert(ethers);
    });

    it("Should handle multiple rapid value updates", async function () {
      const params = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2023,
        serialNumber: "CAT123",
        registrationNumber: "REG123",
        location: "Site A",
        purchasePrice: ethers.parseEther("10"),
        insurancePolicy: "INS-123",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("0.1")
      };

      await heavyEquipmentRWA.connect(agent).registerEquipment(params);

      // Perform 20 rapid updates
      for (let i = 1; i <= 20; i++) {
        await heavyEquipmentRWA.connect(agent).updateEquipmentValue(
          1,
          ethers.parseEther((10 + i * 0.5).toString()),
          `Appraisal ${i}`,
          `QmHash${i}`
        );
      }

      const valuationHistory = await heavyEquipmentRWA.getValuationHistory(1);
      expect(valuationHistory.length).to.equal(21); // Initial + 20 updates

      const equipment = await heavyEquipmentRWA.getEquipmentInfo(1);
      expect(equipment.currentValue).to.equal(ethers.parseEther("20")); // 10 + 20 * 0.5
    });

    it("Should handle burning tokens and recalculate NAV", async function () {
      const params = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2023,
        serialNumber: "CAT123",
        registrationNumber: "REG123",
        location: "Site A",
        purchasePrice: ethers.parseEther("100"),
        insurancePolicy: "INS-123",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("1")
      };

      await heavyEquipmentRWA.connect(agent).registerEquipment(params);
      await heavyEquipmentRWA.connect(agent).mintTokens(
        investor1.address,
        ethers.parseEther("1000")
      );

      const navBefore = await heavyEquipmentRWA.getNetAssetValue();

      // Burn 50% of tokens
      await heavyEquipmentRWA.connect(agent).burnTokens(
        investor1.address,
        ethers.parseEther("500")
      );

      const navAfter = await heavyEquipmentRWA.getNetAssetValue();
      
      // NAV should double (same equipment value, half the tokens)
      expect(navAfter).to.equal(navBefore * 2n);
    });

    it("Should handle equipment with very long serial numbers", async function () {
      const longSerial = "A".repeat(100);
      
      const params = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2023,
        serialNumber: longSerial,
        registrationNumber: "REG123",
        location: "Site A",
        purchasePrice: ethers.parseEther("2"),
        insurancePolicy: "INS-123",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("0.1")
      };

      await heavyEquipmentRWA.connect(agent).registerEquipment(params);

      const equipmentId = await heavyEquipmentRWA.getEquipmentIdBySerial(longSerial);
      expect(equipmentId).to.equal(1n);
    });
  });

  describe("Gas Optimization Tests", function () {
    it("Should efficiently handle batch equipment registration", async function () {
      const batchSize = 10;
      const gasUsed = [];

      for (let i = 0; i < batchSize; i++) {
        const params = {
          equipmentType: "Excavator",
          manufacturer: "Caterpillar",
          model: `Model${i}`,
          yearOfManufacture: 2023,
          serialNumber: `SERIAL${i}`,
          registrationNumber: `REG${i}`,
          location: `Site ${i}`,
          purchasePrice: ethers.parseEther("2"),
          insurancePolicy: `INS-${i}`,
          ipfsDocumentHash: `QmHash${i}`,
          hourlyRentalRate: ethers.parseEther("0.1")
        };

        const tx = await heavyEquipmentRWA.connect(agent).registerEquipment(params);
        const receipt = await tx.wait();
        gasUsed.push(receipt.gasUsed);
      }

      // Gas usage should be relatively consistent
      const avgGas = gasUsed.reduce((a, b) => a + b, 0n) / BigInt(batchSize);
      console.log(`Average gas per registration: ${avgGas.toString()}`);

      expect(await heavyEquipmentRWA.equipmentCounter()).to.equal(batchSize);
    });
  });

  describe("Access Control", function () {
    it("Should prevent non-agents from registering equipment", async function () {
      const params = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2023,
        serialNumber: "CAT123",
        registrationNumber: "REG123",
        location: "Site A",
        purchasePrice: ethers.parseEther("2"),
        insurancePolicy: "INS-123",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("0.1")
      };

      await expect(
        heavyEquipmentRWA.connect(investor1).registerEquipment(params)
      ).to.be.revertedWith("AgentRole: caller does not have the Agent role");
    });

    it("Should prevent non-agents from updating equipment value", async function () {
      const params = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2023,
        serialNumber: "CAT123",
        registrationNumber: "REG123",
        location: "Site A",
        purchasePrice: ethers.parseEther("2"),
        insurancePolicy: "INS-123",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("0.1")
      };

      await heavyEquipmentRWA.connect(agent).registerEquipment(params);

      await expect(
        heavyEquipmentRWA.connect(investor1).updateEquipmentValue(
          1,
          ethers.parseEther("3"),
          "Appraiser",
          "QmHash"
        )
      ).to.be.revertedWith("AgentRole: caller does not have the Agent role");
    });

    it("Should prevent non-agents from recording maintenance", async function () {
      const params = {
        equipmentType: "Excavator",
        manufacturer: "Caterpillar",
        model: "320D",
        yearOfManufacture: 2023,
        serialNumber: "CAT123",
        registrationNumber: "REG123",
        location: "Site A",
        purchasePrice: ethers.parseEther("2"),
        insurancePolicy: "INS-123",
        ipfsDocumentHash: "QmHash",
        hourlyRentalRate: ethers.parseEther("0.1")
      };

      await heavyEquipmentRWA.connect(agent).registerEquipment(params);
      const nextMaintenance = Math.floor(Date.now() / 1000) + 7776000;

      await expect(
        heavyEquipmentRWA.connect(investor1).recordMaintenance(
          1,
          "Maintenance",
          ethers.parseEther("0.1"),
          "Service Co",
          "QmHash",
          nextMaintenance
        )
      ).to.be.revertedWith("AgentRole: caller does not have the Agent role");
    });

    it("Should prevent non-agents from minting tokens", async function () {
      await expect(
        heavyEquipmentRWA.connect(investor1).mintTokens(
          investor2.address,
          ethers.parseEther("100")
        )
      ).to.be.revertedWith("AgentRole: caller does not have the Agent role");
    });

    it("Should prevent non-agents from burning tokens", async function () {
      await heavyEquipmentRWA.connect(agent).mintTokens(
        investor1.address,
        ethers.parseEther("100")
      );

      await expect(
        heavyEquipmentRWA.connect(investor1).burnTokens(
          investor1.address,
          ethers.parseEther("50")
        )
      ).to.be.revertedWith("AgentRole: caller does not have the Agent role");
    });

    it("Should prevent non-owner from setting minimum equipment value", async function () {
      await expect(
        heavyEquipmentRWA.connect(investor1).setMinimumEquipmentValue(
          ethers.parseEther("5")
        )
      ).to.be.revertedWith("Ownable: caller is not the owner");
    });

    it("Should prevent non-owner from emergency withdrawal", async function () {
      await owner.sendTransaction({
        to: heavyEquipmentRWA.target,
        value: ethers.parseEther("1")
      });

      await expect(
        heavyEquipmentRWA.connect(investor1).emergencyWithdraw(
          investor1.address,
          ethers.parseEther("1")
        )
      ).to.be.revertedWith("Ownable: caller is not the owner");
    });
  });
});