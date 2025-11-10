import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

/**
 * Heavy Equipment RWA Token Deployment Module
 * 
 * This module deploys an ERC-3643 compliant tokenized real-world asset (RWA)
 * system for heavy equipment with complete T-REX protocol infrastructure.
 * 
 * Architecture:
 * - ONCHAINID: Identity management for all participants
 * - T-REX Protocol: Compliance and registry infrastructure
 * - Custom Token: HeavyEquipmentRWA with specialized equipment features
 */
const HeavyEquipmentRWAModule = buildModule("HeavyEquipmentRWAModule", (m) => {
    // ============================================
    // CONFIGURATION PARAMETERS
    // ============================================
    
    // Account Management
    const tokenOwner = m.getParameter("tokenOwner", m.getAccount(0));
    const agentAccount = m.getParameter("agentAccount", m.getAccount(1));
    const claimIssuerAccount = m.getParameter("claimIssuerAccount", m.getAccount(2));

    // Token Configuration
    const tokenName = m.getParameter("tokenName", "Heavy Equipment Token");
    const tokenSymbol = m.getParameter("tokenSymbol", "HEQT");
    const tokenDecimals = m.getParameter("tokenDecimals", 0);
    
    // Compliance Configuration
    const defaultCountry = m.getParameter("defaultCountry", 840); // USA (ISO 3166-1)
    const claimTopics = m.getParameter("claimTopics", [1, 2, 3]); // KYC, AML, Accredited

    // ============================================
    // PHASE 1: ONCHAINID INFRASTRUCTURE
    // ============================================
    
    const tokenOwnerIdentity = m.contract("Identity", [tokenOwner, false], { 
        id: "TokenOwnerIdentity" 
    });

    const agentIdentity = m.contract("Identity", [agentAccount, false], { 
        id: "AgentIdentity" 
    });

    const claimIssuerIdentity = m.contract("Identity", [claimIssuerAccount, false], { 
        id: "ClaimIssuerIdentity" 
    });

    // Deploy ClaimIssuer contract (not just identity)
    const claimIssuer = m.contract("ClaimIssuer", [claimIssuerIdentity], { 
        id: "ClaimIssuer",
        after: [claimIssuerIdentity]
    });

    // ============================================
    // PHASE 2: T-REX CORE REGISTRIES
    // ============================================
    
    // Claim Topics Registry
    const claimTopicsRegistry = m.contract("ClaimTopicsRegistry", [], { 
        id: "ClaimTopicsRegistry" 
    });
    
    m.call(claimTopicsRegistry, "init", [], { 
        id: "InitClaimTopicsRegistry",
        after: [claimTopicsRegistry]
    });

    // Trusted Issuers Registry
    const trustedIssuersRegistry = m.contract("TrustedIssuersRegistry", [], { 
        id: "TrustedIssuersRegistry" 
    });
    
    m.call(trustedIssuersRegistry, "init", [], { 
        id: "InitTrustedIssuersRegistry",
        after: [trustedIssuersRegistry]
    });

    // Identity Registry Storage
    const identityRegistryStorage = m.contract("IdentityRegistryStorage", [], { 
        id: "IdentityRegistryStorage" 
    });
    
    m.call(identityRegistryStorage, "init", [], { 
        id: "InitIdentityRegistryStorage",
        after: [identityRegistryStorage]
    });

    // Modular Compliance
    const modularCompliance = m.contract("ModularCompliance", [], { 
        id: "ModularCompliance" 
    });
    
    m.call(modularCompliance, "init", [], { 
        id: "InitModularCompliance",
        after: [modularCompliance]
    });

    // Identity Registry (depends on other registries)
    const identityRegistry = m.contract("IdentityRegistry", [], { 
        id: "IdentityRegistry" 
    });
    
    m.call(identityRegistry, "init", [
        trustedIssuersRegistry,
        claimTopicsRegistry,
        identityRegistryStorage
    ], { 
        id: "InitIdentityRegistry",
        after: [
            identityRegistry,
            trustedIssuersRegistry,
            claimTopicsRegistry,
            identityRegistryStorage
        ]
    });

    // ============================================
    // PHASE 3: TOKEN DEPLOYMENT
    // ============================================
    
    const token = m.contract("HeavyEquipmentRWA", [], { 
        id: "HeavyEquipmentRWAToken"
    });

    m.call(token, "init", [
        identityRegistry,
        modularCompliance,
        tokenName,
        tokenSymbol,
        tokenDecimals,
        tokenOwnerIdentity
    ], { 
        id: "InitToken",
        after: [token, identityRegistry, modularCompliance, tokenOwnerIdentity]
    });

    // ============================================
    // PHASE 4: COMPLIANCE CONFIGURATION
    // ============================================
    
    // Add required claim topics (KYC, AML, Accredited Investor)
    const addKYCTopic = m.call(claimTopicsRegistry, "addClaimTopic", [1], { 
        id: "AddKYCTopic",
        after: [claimTopicsRegistry]
    });
    
    const addAMLTopic = m.call(claimTopicsRegistry, "addClaimTopic", [2], { 
        id: "AddAMLTopic",
        after: [claimTopicsRegistry]
    });
    
    const addAccreditedTopic = m.call(claimTopicsRegistry, "addClaimTopic", [3], { 
        id: "AddAccreditedTopic",
        after: [claimTopicsRegistry]
    });

    // Register trusted claim issuer (must happen AFTER claim topics are added)
    const addTrustedIssuer = m.call(trustedIssuersRegistry, "addTrustedIssuer", [
        claimIssuer,
        claimTopics
    ], {
        id: "AddTrustedClaimIssuer",
        after: [claimIssuer, addKYCTopic, addAMLTopic, addAccreditedTopic]
    });

    // ============================================
    // PHASE 5: CONTRACT BINDINGS
    // ============================================
    
    // Bind Identity Registry Storage to Identity Registry
    m.call(identityRegistryStorage, "bindIdentityRegistry", [identityRegistry], {
        id: "BindIdentityRegistryStorage"
    });

    // Bind Token to Modular Compliance
    m.call(modularCompliance, "bindToken", [token], {
        id: "BindModularCompliance"
    });

    // ============================================
    // PHASE 6: AGENT CONFIGURATION
    // ============================================
    
    // Grant agent permissions across all contracts
    m.call(identityRegistry, "addAgent", [agentAccount], { 
        id: "AddAgentToIdentityRegistry" 
    });

    m.call(identityRegistryStorage, "addAgent", [agentAccount], {
        id: "AddAgentToIdentityRegistryStorage"
    });

    m.call(token, "addAgent", [agentAccount], {
        id: "AddAgentToToken"
    });

    // ============================================
    // PHASE 7: IDENTITY REGISTRATION
    // ============================================
    
    // Register token owner identity
    m.call(identityRegistry, "registerIdentity", [
        tokenOwner,
        tokenOwnerIdentity,
        defaultCountry
    ], { 
        id: "RegisterTokenOwnerIdentity"
    });

    // Register agent identity
    m.call(identityRegistry, "registerIdentity", [
        agentAccount,
        agentIdentity,
        defaultCountry
    ], { 
        id: "RegisterAgentIdentity"
    });

    // ============================================
    // PHASE 8: TOKEN ACTIVATION
    // ============================================
    
    // Unpause token to enable transfers
    m.call(token, "unpause", [], {
        id: "UnpauseToken"
    });

    // ============================================
    // EXPORTS
    // ============================================
    
    return {
        // Primary Token Contract
        token,

        // T-REX Infrastructure
        identityRegistry,
        identityRegistryStorage,
        trustedIssuersRegistry,
        claimTopicsRegistry,
        modularCompliance,

        // Identity Contracts
        tokenOwnerIdentity,
        agentIdentity,
        claimIssuerIdentity,
        
        // Claim Issuer
        claimIssuer,

        // Account Addresses (for reference)
        accounts: {
            tokenOwner,
            agentAccount,
            claimIssuerAccount
        }
    };
});

export default HeavyEquipmentRWAModule;