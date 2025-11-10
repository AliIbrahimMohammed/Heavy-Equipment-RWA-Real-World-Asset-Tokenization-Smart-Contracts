// SPDX-License-Identifier: GPL-3.0
pragma solidity 0.8.28;

import "@erc3643/token/Token.sol";
import "./EquipmentStorage.sol";

/**
 * @title HeavyEquipmentRWA
 * @dev Optimized security token for tokenizing heavy equipment as RWA
 */
contract HeavyEquipmentRWA is Token {
    
    uint256 public equipmentCounter;
    uint256 public minimumEquipmentValue = 1_000_000;
    uint256 public totalEquipmentValue;
    
    mapping(uint256 => EquipmentStorage.Equipment) public equipments;
    mapping(string => uint256) public serialNumberToId;
    mapping(uint256 => EquipmentStorage.MaintenanceRecord[]) public maintenanceHistory;
    mapping(uint256 => EquipmentStorage.ValuationRecord[]) public valuationHistory;
    
    event EquipmentRegistered(uint256 indexed equipmentId, string serialNumber, uint256 purchasePrice);
    event EquipmentValueUpdated(uint256 indexed equipmentId, uint256 newValue);
    event MaintenanceRecorded(uint256 indexed equipmentId, uint256 cost);
    
    error InvalidEquipmentId();
    error EquipmentValueBelowMinimum();
    error SerialNumberRequired();
    error SerialNumberAlreadyRegistered();
    error InvalidYear();
    error ValueMustBePositive();
    error LocationRequired();
    error DescriptionRequired();
    error InvalidDate();
    error HashRequired();
    error InvalidMinimum();
    error InvestorNotVerified();
    error ZeroAddress();
    error InvalidAmount();
    
    modifier validEquipmentId(uint256 _id) {
        if (_id == 0 || _id > equipmentCounter) revert InvalidEquipmentId();
        _;
    }
    
    modifier onlyVerifiedInvestor(address _investor) {
        if (!_tokenIdentityRegistry.isVerified(_investor)) revert InvestorNotVerified();
        _;
    }
    
    function registerEquipment(EquipmentStorage.EquipmentParams calldata p) external onlyAgent returns (uint256) {
        if (p.purchasePrice < minimumEquipmentValue) revert EquipmentValueBelowMinimum();
        if (bytes(p.serialNumber).length == 0) revert SerialNumberRequired();
        if (serialNumberToId[p.serialNumber] != 0) revert SerialNumberAlreadyRegistered();
        
        uint256 currentYear = (block.timestamp / 365 days) + 1970;
        if (p.yearOfManufacture > currentYear || p.yearOfManufacture < 1900) revert InvalidYear();
        
        uint256 id = ++equipmentCounter;
        EquipmentStorage.Equipment storage eq = equipments[id];
        
        eq.id = id;
        eq.equipmentType = p.equipmentType;
        eq.manufacturer = p.manufacturer;
        eq.model = p.model;
        eq.yearOfManufacture = p.yearOfManufacture;
        eq.serialNumber = p.serialNumber;
        eq.registrationNumber = p.registrationNumber;
        eq.location = p.location;
        eq.purchasePrice = p.purchasePrice;
        eq.currentValue = p.purchasePrice;
        eq.isActive = true;
        eq.isOperational = true;
        eq.lastMaintenanceDate = block.timestamp;
        eq.nextMaintenanceDate = block.timestamp + 90 days;
        eq.insurancePolicy = p.insurancePolicy;
        eq.ipfsDocumentHash = p.ipfsDocumentHash;
        eq.registrationDate = block.timestamp;
        eq.hourlyRentalRate = p.hourlyRentalRate;
        
        serialNumberToId[p.serialNumber] = id;
        totalEquipmentValue += p.purchasePrice;
        
        valuationHistory[id].push(EquipmentStorage.ValuationRecord({
            date: block.timestamp,
            value: p.purchasePrice,
            appraiser: "Initial",
            ipfsDocumentHash: p.ipfsDocumentHash
        }));
        
        emit EquipmentRegistered(id, p.serialNumber, p.purchasePrice);
        return id;
    }
    
    function updateEquipmentValue(uint256 _id, uint256 _val, string calldata _app, string calldata _hash) 
        external onlyAgent validEquipmentId(_id) {
        if (_val == 0) revert ValueMustBePositive();
        
        EquipmentStorage.Equipment storage eq = equipments[_id];
        totalEquipmentValue = totalEquipmentValue - eq.currentValue + _val;
        eq.currentValue = _val;
        
        valuationHistory[_id].push(EquipmentStorage.ValuationRecord({
            date: block.timestamp,
            value: _val,
            appraiser: _app,
            ipfsDocumentHash: _hash
        }));
        
        emit EquipmentValueUpdated(_id, _val);
    }
    
    function updateLocation(uint256 _id, string calldata _loc) external onlyAgent validEquipmentId(_id) {
        if (bytes(_loc).length == 0) revert LocationRequired();
        equipments[_id].location = _loc;
    }
    
    function recordMaintenance(
        uint256 _id,
        string calldata _desc,
        uint256 _cost,
        string calldata _by,
        string calldata _hash,
        uint256 _next
    ) external onlyAgent validEquipmentId(_id) {
        if (bytes(_desc).length == 0) revert DescriptionRequired();
        if (_next <= block.timestamp) revert InvalidDate();
        
        EquipmentStorage.Equipment storage eq = equipments[_id];
        eq.lastMaintenanceDate = block.timestamp;
        eq.nextMaintenanceDate = _next;
        
        maintenanceHistory[_id].push(EquipmentStorage.MaintenanceRecord({
            date: block.timestamp,
            description: _desc,
            cost: _cost,
            performedBy: _by,
            ipfsDocumentHash: _hash
        }));
        
        emit MaintenanceRecorded(_id, _cost);
    }
    
    function updateStatus(uint256 _id, bool _active, bool _operational) 
        external onlyAgent validEquipmentId(_id) {
        EquipmentStorage.Equipment storage eq = equipments[_id];
        eq.isActive = _active;
        eq.isOperational = _operational;
    }
    
    function updateDocuments(uint256 _id, string calldata _hash) 
        external onlyAgent validEquipmentId(_id) {
        if (bytes(_hash).length == 0) revert HashRequired();
        equipments[_id].ipfsDocumentHash = _hash;
    }
    
    function getEquipmentInfo(uint256 _id) external view validEquipmentId(_id) 
        returns (EquipmentStorage.Equipment memory) {
        return equipments[_id];
    }
    
    function getNetAssetValue() external view returns (uint256) {
        if (_totalSupply == 0) return 0;
        return (totalEquipmentValue * (10 ** _tokenDecimals)) / _totalSupply;
    }
    
    function getMaintenanceHistory(uint256 _id) external view validEquipmentId(_id) 
        returns (EquipmentStorage.MaintenanceRecord[] memory) {
        return maintenanceHistory[_id];
    }
    
    function getValuationHistory(uint256 _id) external view validEquipmentId(_id) 
        returns (EquipmentStorage.ValuationRecord[] memory) {
        return valuationHistory[_id];
    }
    
    function getEquipmentIdBySerial(string calldata _serial) external view returns (uint256) {
        return serialNumberToId[_serial];
    }
    
    function mintTokens(address _to, uint256 _amt) external onlyAgent onlyVerifiedInvestor(_to) {
        if (_to == address(0)) revert ZeroAddress();
        if (_amt == 0) revert InvalidAmount();
        mint(_to, _amt);
    }
    
    function burnTokens(address _from, uint256 _amt) external onlyAgent {
        if (_from == address(0)) revert ZeroAddress();
        if (_amt == 0) revert InvalidAmount();
        burn(_from, _amt);
    }
    
    function setMinimumEquipmentValue(uint256 _min) external onlyOwner {
        if (_min == 0) revert InvalidMinimum();
        minimumEquipmentValue = _min;
    }
    
    receive() external payable {}
    
    function emergencyWithdraw(address payable _to, uint256 _amt) external onlyOwner {
        if (_to == address(0)) revert ZeroAddress();
        if (_amt == 0 || _amt > address(this).balance) revert InvalidAmount();
        (bool success, ) = _to.call{value: _amt}("");
        require(success, "Transfer failed");
    }
}
