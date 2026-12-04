variable "subscription_id" {
  description = "Azure Subscription ID"
  type        = string
}

variable "resource_group_name" {
  description = "Existing Resource Group Name"
  type        = string
}

variable "location" {
  description = "Azure Region"
  type        = string
  default     = "Central India"
}

variable "vnet_name" {
  description = "Virtual Network Name"
  type        = string
}

variable "vnet_address_space" {
  description = "VNet Address Space"
  type        = list(string)
}

variable "subnet_name" {
  description = "Subnet Name"
  type        = string
}

variable "subnet_address_prefixes" {
  description = "Subnet Address Prefixes"
  type        = list(string)
}

variable "nsg_name" {
  description = "Network Security Group Name"
  type        = string
}

variable "vm_name" {
  description = "Virtual Machine Name"
  type        = string
}

variable "vm_size" {
  description = "Azure VM Size"
  type        = string
}

variable "admin_username" {
  description = "VM Administrator Username"
  type        = string
}

variable "admin_ip_cidr" {
  description = "Admin Public IP CIDR"
  type        = string
}

variable "ssh_public_key_path" {
  description = "Path to SSH Public Key"
  type        = string
}

variable "tags" {
  description = "Resource Tags"
  type        = map(string)
}