// SPDX-License-Identifier: GPL-3.0
pragma solidity 0.8.28; 

/**
 * @title EquipmentStorage
 * @dev Optimized library for equipment data structures
 */
library EquipmentStorage {
    
    struct EquipmentParams {
        string equipmentType;
        string manufacturer;
        string model;
        uint256 yearOfManufacture;
        string serialNumber;
        string registrationNumber;
        string location;
        uint256 purchasePrice;
        string insurancePolicy;
        string ipfsDocumentHash;
        uint256 hourlyRentalRate;
    }
    
    struct Equipment {
        uint256 id;
        string equipmentType;
        string manufacturer;
        string model;
        uint256 yearOfManufacture;
        string serialNumber;
        string registrationNumber;
        string location;
        uint256 purchasePrice;
        uint256 currentValue;
        bool isActive;
        bool isOperational;
        uint256 lastMaintenanceDate;
        uint256 nextMaintenanceDate;
        string insurancePolicy;
        string ipfsDocumentHash;
        uint256 registrationDate;
        uint256 hourlyRentalRate;
    }
    
    struct MaintenanceRecord {
        uint256 date;
        string description;
        uint256 cost;
        string performedBy;
        string ipfsDocumentHash;
    }
    
    struct ValuationRecord {
        uint256 date;
        uint256 value;
        string appraiser;
        string ipfsDocumentHash;
    }
}
